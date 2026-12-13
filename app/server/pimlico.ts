import addresses from "../src/chain/abi/addresses.json";

// The Pimlico key stays on the server. The browser sends bundler/paymaster calls here and we forward
// them, but only for user operations that a stock SimpleAccount (EIP-7702) sends to our own contracts,
// so the key can't sponsor anything else.
//
// Checking the call data alone isn't enough: what `execute` does is up to the account's code. So the
// sender must be delegated to the SimpleAccount logic that permissionless uses, either by the 7702
// authorization in the operation itself or already on-chain, and no other factory may deploy it.

const A = (addresses as Record<string, Record<string, string | number>>)["11155111"];
const USDT_MOCK = "0xa7da08fafdc9097cc0e7d4f113a61e31d7e8e9b0";
const TARGETS = new Set([A.Snitch, A.SnitchRooms, A.SnitchPass, A.SnitchWardrobe, A.SnitchPots, A.SnitchProfile, A.Dollar, USDT_MOCK].filter(Boolean).map((a) => String(a).toLowerCase()));

// permissionless `to7702SimpleSmartAccount` (EntryPoint v0.8) delegates to this SimpleAccount.
export const SIMPLE_7702 = "0xe6cae83bde06e4c305530e199d7217f42808555b";
// What a delegated EOA's code reads as: the 7702 designator then the logic address.
const DELEGATED = "0xef0100" + SIMPLE_7702.slice(2);
// EntryPoint v0.8 marks a 7702 sender with this in place of a factory.
const MARK_7702 = new Set(["0x7702", "0x7702000000000000000000000000000000000000"]);

const RPC = "https://ethereum-sepolia-rpc.publicnode.com";

const READS = new Set(["eth_chainId", "eth_supportedEntryPoints", "eth_getUserOperationReceipt", "eth_getUserOperationByHash", "pimlico_getUserOperationGasPrice", "pimlico_getUserOperationStatus"]);
const WITH_OP = new Set(["eth_sendUserOperation", "eth_estimateUserOperationGas", "pm_getPaymasterStubData", "pm_getPaymasterData", "pm_sponsorUserOperation"]);

// SimpleAccount.execute(address,uint256,bytes): target, then value.
const EXECUTE = "0xb61d27f6";

// Generous ceilings. The heaviest move measured is ~1.04M gas (contracts/MEASUREMENTS.md).
const CAPS: Record<string, bigint> = {
  callGasLimit: 8_000_000n,
  verificationGasLimit: 1_500_000n,
  preVerificationGas: 1_500_000n,
  paymasterVerificationGasLimit: 1_000_000n,
  paymasterPostOpGasLimit: 500_000n,
};

type Op = Record<string, unknown> & {
  sender?: string;
  callData?: string;
  factory?: string;
  initCode?: string;
  eip7702Auth?: { address?: string };
};
type Call = { method?: string; params?: unknown[] };
export type CodeOf = (address: string) => Promise<string>;

const lower = (v: unknown) => String(v ?? "").toLowerCase();

/** The parts of the check that need no network: what is called, with what, by what kind of account. */
export function shapeOk(op: Op): boolean {
  const data = lower(op.callData);
  if (!data.startsWith(EXECUTE) || data.length < 138) return false;
  if (!TARGETS.has("0x" + data.slice(34, 74))) return false; // target
  if (BigInt("0x" + data.slice(74, 138)) !== 0n) return false; // value: never move ETH
  const factory = lower(op.factory ?? op.initCode);
  if (factory && factory !== "0x" && !MARK_7702.has(factory.slice(0, 42)) && !MARK_7702.has(factory)) return false;
  if (op.eip7702Auth && lower(op.eip7702Auth.address) !== SIMPLE_7702) return false;
  for (const [field, cap] of Object.entries(CAPS)) {
    const v = op[field];
    if (v === undefined || v === null || v === "0x") continue;
    try {
      if (BigInt(String(v)) > cap) return false;
    } catch {
      return false;
    }
  }
  return true;
}

// No cache: a 7702 delegation can be changed at any time, so check the live code on every request.
async function senderOk(op: Op, codeOf: CodeOf): Promise<boolean> {
  if (op.eip7702Auth) return true; // shapeOk pinned its address to SimpleAccount
  const sender = lower(op.sender);
  if (!/^0x[0-9a-f]{40}$/.test(sender)) return false;
  return lower(await codeOf(sender)) === DELEGATED;
}

export async function allowed(call: Call, codeOf: CodeOf = rpcCode): Promise<boolean> {
  if (!call.method) return false;
  if (READS.has(call.method)) return true;
  if (!WITH_OP.has(call.method)) return false;
  const op = call.params?.[0] as Op | undefined;
  if (!op || typeof op !== "object" || !shapeOk(op)) return false;
  return senderOk(op, codeOf);
}

async function rpcCode(address: string): Promise<string> {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_getCode",
      params: [address, "latest"],
    }),
  });
  const out = (await res.json()) as { result?: string };
  return out.result ?? "0x";
}

const MAX_BATCH = 8;

export async function forward(body: unknown, key: string | undefined, codeOf: CodeOf = rpcCode): Promise<Response> {
  if (!key) return Response.json({ error: "gasless play is not configured" }, { status: 503 });
  const calls = (Array.isArray(body) ? body : [body]) as Call[];
  if (!calls.length || calls.length > MAX_BATCH) return Response.json({ error: "not allowed" }, { status: 403 });
  let ok: boolean[];
  try {
    ok = await Promise.all(calls.map((c) => allowed(c, codeOf)));
  } catch {
    return Response.json({ error: "could not check the account, try again" }, { status: 502 });
  }
  if (!ok.every(Boolean)) return Response.json({ error: "not allowed" }, { status: 403 });
  const res = await fetch(`https://api.pimlico.io/v2/sepolia/rpc?apikey=${key}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return new Response(res.body, {
    status: res.status,
    headers: { "content-type": "application/json" },
  });
}
