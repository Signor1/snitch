import { createWalletClient, http, parseAbi, parseEventLogs, type Abi, type Address, type Hex, type PublicClient } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import snitchAbi from "./abi/Snitch.json";
import addresses from "./abi/addresses.json";
import { revealFor, within } from "./tx";
import { logsClient, type Wallet } from "./wallet";

// "Check it yourself": re-proves a settled run from public data only, in the player's browser.
//  1. draw      the Started event: the snitch was drawn by the contract with FHE randomness
//  2. sealed    every move of the run happened after the draw and before the reveal
//  3. opened    the WalkedAway event: the handles made public, and only then
//  4. kms       Zama's relayer decrypts those handles again, and Zama's KMSVerifier contract checks
//               the key holders' signatures on the result (a read call: nothing to trust but Sepolia)
//  5. recorded  the Settled event holds the same values, from a transaction that verified the proof

const A = (addresses as Record<string, Record<string, string | number>>)["11155111"];
export const SNITCH = A.Snitch as Address;
const FROM = BigInt(A.snitchBlock ?? 0);
const abi = snitchAbi as Abi;
/** Zama's KMSVerifier on Sepolia (@fhevm/solidity ZamaConfig). */
export const KMS_VERIFIER = "0xbE0E383937d564D7FF0BC3b46c51f0bF8d5C311A" as Address;
const kmsAbi = parseAbi(["function verifyDecryptionEIP712KMSSignatures(bytes32[] handlesList, bytes decryptedResult, bytes decryptionProof) returns (bool)"]);
export const NOBODY = 255;
export const SOURCE = "https://github.com/Signor1/snitch/blob/main/contracts/contracts/Snitch.sol";

export type StepId = "draw" | "sealed" | "opened" | "kms" | "recorded";
export type StepState = "wait" | "run" | "ok" | "fail";
export interface Step {
  id: StepId;
  state: StepState;
  detail?: string;
  tx?: Hex;
}
export const STEPS: StepId[] = ["draw", "sealed", "opened", "kms", "recorded"];

type Ev = { eventName: string; args: Record<string, unknown>; transactionHash: Hex; blockNumber: bigint; logIndex: number };

export interface RunTrail {
  started?: Ev;
  moves: Ev[];
  walked?: Ev;
  settled?: Ev;
}

const MOVES = new Set(["JobRun", "Tailed", "Wiretapped", "Rumoured", "Accused"]);
const order = (a: Ev, b: Ev) => (a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1);

/** One run's events, in chain order. */
export function trailOf(events: Ev[], run: number): RunTrail {
  const mine = events.filter((e) => Number(e.args.run) === run).sort(order);
  return {
    started: mine.find((e) => e.eventName === "Started"),
    moves: mine.filter((e) => MOVES.has(e.eventName)),
    walked: mine.find((e) => e.eventName === "WalkedAway"),
    settled: mine.find((e) => e.eventName === "Settled"),
  };
}

/** Moves outside the draw→reveal window would mean the secret could have been known while playing. */
export function sealedProblem(t: RunTrail): string | undefined {
  if (!t.started || !t.walked) return "The run's start or walk-away is missing.";
  if (t.moves.some((m) => order(m, t.started!) < 0)) return "A move came before the draw.";
  if (t.moves.some((m) => order(m, t.walked!) > 0)) return "A move came after the reveal.";
  return undefined;
}

/** The walk-away handles in reveal order: payout, snitch, heat, skimmer, second snitch. */
export const revealHandlesOf = (walked: Ev): Hex[] => ["payout", "snitch", "heat", "skimmer", "second"].map((k) => walked.args[k] as Hex);

export interface Reveal {
  payout: number;
  snitch: number;
  heat: number;
  skimmer: number;
  second: number;
}
const KEYS: (keyof Reveal)[] = ["payout", "snitch", "heat", "skimmer", "second"];

export const revealFromClears = (handles: Hex[], clears: Record<string, unknown>): Reveal =>
  Object.fromEntries(KEYS.map((k, i) => [k, Number(clears[handles[i]] ?? NaN)])) as unknown as Reveal;

/** Which recorded values differ from the freshly decrypted ones. */
export function mismatches(recorded: Record<string, unknown>, fresh: Reveal): (keyof Reveal)[] {
  return KEYS.filter((k) => Number(recorded[k]) !== fresh[k]);
}

/** Everything the player address emitted on Snitch, read in parallel chunks (public nodes cap log ranges). */
async function eventsOf(pub: PublicClient, player: Address): Promise<Ev[]> {
  const latest = await pub.getBlockNumber();
  const STEP = 40_000n;
  const ranges: [bigint, bigint][] = [];
  for (let from = FROM; from <= latest; from += STEP) ranges.push([from, from + STEP - 1n > latest ? latest : from + STEP - 1n]);
  // the player is the first indexed topic of every game event
  const topic = ("0x" + player.slice(2).toLowerCase().padStart(64, "0")) as Hex;
  const chunks = await Promise.all(
    ranges.map(([fromBlock, toBlock]) =>
      pub.request({ method: "eth_getLogs", params: [{ address: SNITCH, topics: [null, topic], fromBlock: `0x${fromBlock.toString(16)}`, toBlock: `0x${toBlock.toString(16)}` }] }),
    ),
  );
  return parseEventLogs({ abi, logs: chunks.flat() as never, strict: false }) as unknown as Ev[];
}

// Public decryption needs no signer, but the SDK is built around a wallet: lend it a throwaway one.
function reader(pub: PublicClient): Wallet {
  const account = privateKeyToAccount(generatePrivateKey());
  return { kind: "game", address: account.address, wallet: createWalletClient({ account, chain: sepolia, transport: http() }), pub };
}

export interface Verdict {
  ok: boolean;
  run: number;
  chapter?: number;
  reveal?: Reveal;
  signers?: number;
}

/** Runs the five checks, reporting each step as it goes. `run` omitted: the player's latest settled run. */
export async function verifyRun(player: Address, run: number | undefined, report: (s: Step) => void, wallet?: Wallet): Promise<Verdict> {
  const pub = logsClient();
  const fail = (id: StepId, detail: string, v: Partial<Verdict> = {}): Verdict => (report({ id, state: "fail", detail }), { ok: false, run: run ?? 0, ...v });

  report({ id: "draw", state: "run" });
  const events = await within(eventsOf(pub, player), 90_000, "Reading the run");
  if (run === undefined) {
    const last = events.filter((e) => e.eventName === "Settled").sort(order).pop();
    if (!last) return fail("draw", "This player has no settled run yet.");
    run = Number(last.args.run);
  }
  const t = trailOf(events, run);
  if (!t.started) return fail("draw", "No start found for this run.");
  report({ id: "draw", state: "ok", tx: t.started.transactionHash, detail: `Block ${t.started.blockNumber}` });

  report({ id: "sealed", state: "run" });
  const problem = sealedProblem(t);
  if (problem) return fail("sealed", problem);
  const blocks = Number(t.walked!.blockNumber - t.started.blockNumber);
  report({ id: "sealed", state: "ok", detail: `${t.moves.length} move${t.moves.length === 1 ? "" : "s"} over ${blocks.toLocaleString("en-US")} blocks, about ${Math.max(1, Math.round((blocks * 12) / 60))} min` });

  report({ id: "opened", state: "ok", tx: t.walked!.transactionHash, detail: `Block ${t.walked!.blockNumber}` });

  report({ id: "kms", state: "run" });
  const handles = revealHandlesOf(t.walked!);
  let fresh: Reveal;
  let signers = 0;
  try {
    const pubDec = await revealFor(wallet ?? reader(pub), handles);
    const verified = await within(pub.readContract({ address: KMS_VERIFIER, abi: kmsAbi, functionName: "verifyDecryptionEIP712KMSSignatures", args: [handles, pubDec.abiEncodedClearValues as Hex, pubDec.decryptionProof as Hex] }), 30_000, "The proof check");
    if (!verified) return fail("kms", "Zama's verifier rejected the signatures.");
    fresh = revealFromClears(handles, pubDec.clearValues as Record<string, unknown>);
    signers = parseInt(String(pubDec.decryptionProof).slice(2, 4), 16) || 0;
  } catch (e) {
    return fail("kms", /revert/i.test(String((e as Error).message)) ? "Zama's verifier rejected the signatures." : "Zama's network didn't answer. Try again in a moment.");
  }
  report({ id: "kms", state: "ok", detail: signers ? `${signers} key holders signed` : undefined });

  report({ id: "recorded", state: "run" });
  if (!t.settled) return fail("recorded", "This run hasn't been settled yet.", { reveal: fresh, signers });
  const off = mismatches(t.settled.args, fresh);
  if (off.length) return fail("recorded", `The record differs on: ${off.join(", ")}.`, { reveal: fresh, signers });
  report({ id: "recorded", state: "ok", tx: t.settled.transactionHash, detail: `Block ${t.settled.blockNumber}` });
  return { ok: true, run, chapter: Number(t.started.args.chapter), reveal: fresh, signers };
}
