import { describe, expect, it } from "vitest";
import addresses from "../src/chain/abi/addresses.json";
import { allowed, forward, SIMPLE_7702 } from "./pimlico";

// execute(address,uint256,bytes) call data, as SimpleAccount encodes it.
const SNITCH = addresses["11155111"].Snitch.toLowerCase();
const word = (hex: string) => hex.replace(/^0x/, "").padStart(64, "0");
const execute = (target: string, value = 0n) => "0xb61d27f6" + word(target) + word(value.toString(16)) + word("60") + word("0");

const PLAYER = "0x6a001a60ee3a98b0ffb5a43aed285529eadb1709";
const ATTACKER_LOGIC = "0x1111111111111111111111111111111111111111";
const delegatedTo = (logic: string) => async () => "0xef0100" + logic.slice(2);
const plainEoa = async () => "0x";

const op = (extra: Record<string, unknown> = {}) => ({ sender: PLAYER, callData: execute(SNITCH), ...extra });
const call = (o: unknown, method = "pm_getPaymasterData") => ({ method, params: [o, "0x4337084d9e255ff0702461cf8895ce9e3b5ff108", "0xaa36a7"] });

describe("gas sponsorship proxy", () => {
  it("lets a game wallet delegated to SimpleAccount call our contracts", async () => {
    expect(await allowed(call(op()), delegatedTo(SIMPLE_7702))).toBe(true);
  });

  it("lets the first move through when it carries the SimpleAccount 7702 authorization", async () => {
    const first = op({ factory: "0x7702", eip7702Auth: { address: SIMPLE_7702, chainId: "0xaa36a7" } });
    expect(await allowed(call(first), plainEoa)).toBe(true);
  });

  it("refuses an account delegated to someone else's code", async () => {
    expect(await allowed(call(op()), delegatedTo(ATTACKER_LOGIC))).toBe(false);
    expect(await allowed(call(op()), plainEoa)).toBe(false);
  });

  it("refuses a 7702 authorization to any other contract", async () => {
    expect(await allowed(call(op({ eip7702Auth: { address: ATTACKER_LOGIC } })), plainEoa)).toBe(false);
  });

  it("refuses a factory that would deploy its own account", async () => {
    expect(await allowed(call(op({ factory: ATTACKER_LOGIC, factoryData: "0x1234" })), delegatedTo(SIMPLE_7702))).toBe(false);
    expect(await allowed(call(op({ initCode: ATTACKER_LOGIC + "1234" })), delegatedTo(SIMPLE_7702))).toBe(false);
  });

  it("refuses calls to other contracts and calls that move ETH", async () => {
    expect(await allowed(call(op({ callData: execute(ATTACKER_LOGIC) })), delegatedTo(SIMPLE_7702))).toBe(false);
    expect(await allowed(call(op({ callData: execute(SNITCH, 1n) })), delegatedTo(SIMPLE_7702))).toBe(false);
    expect(await allowed(call(op({ callData: "0x12345678" })), delegatedTo(SIMPLE_7702))).toBe(false);
  });

  it("refuses gas limits far above the heaviest move", async () => {
    expect(await allowed(call(op({ callGasLimit: "0x" + (30_000_000).toString(16) })), delegatedTo(SIMPLE_7702))).toBe(false);
    expect(await allowed(call(op({ callGasLimit: "0x" + (2_000_000).toString(16) })), delegatedTo(SIMPLE_7702))).toBe(true);
  });

  it("only forwards known methods", async () => {
    expect(await allowed({ method: "eth_chainId" })).toBe(true);
    expect(await allowed({ method: "eth_sendRawTransaction", params: ["0x"] })).toBe(false);
    expect(await allowed({})).toBe(false);
  });

  it("answers 503 without a key and 403 for a refused or oversized batch", async () => {
    expect((await forward({ method: "eth_chainId" }, undefined)).status).toBe(503);
    expect((await forward(call(op()), "k", delegatedTo(ATTACKER_LOGIC))).status).toBe(403);
    expect((await forward(Array(9).fill({ method: "eth_chainId" }), "k")).status).toBe(403);
    expect((await forward([], "k")).status).toBe(403);
  });
});
