import { describe, expect, it } from "vitest";
import type { Hex } from "viem";
import { droppedRuns } from "./record";
import { mismatches, revealFromClears, revealHandlesOf, sealedProblem, trailOf } from "./verify";

type Ev = Parameters<typeof trailOf>[0][number];
let i = 0;
const ev = (eventName: string, block: number, args: Record<string, unknown> = {}, run = 2): Ev => ({ eventName, blockNumber: BigInt(block), logIndex: i++, transactionHash: `0x${block.toString(16).padStart(64, "0")}` as Hex, args: { run, ...args } });

const H = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hex;
const walked = (block: number) => ev("WalkedAway", block, { payout: H(1), snitch: H(2), heat: H(3), skimmer: H(4), second: H(5) });

describe("check it yourself", () => {
  it("keeps one run's events in chain order and ignores other runs", () => {
    const t = trailOf([ev("Settled", 30), walked(20), ev("JobRun", 12), ev("Started", 10), ev("JobRun", 15), ev("Started", 1, {}, 1)], 2);
    expect(t.started?.blockNumber).toBe(10n);
    expect(t.moves.map((m) => m.blockNumber)).toEqual([12n, 15n]);
    expect(t.walked?.blockNumber).toBe(20n);
    expect(t.settled?.blockNumber).toBe(30n);
  });

  it("accepts a run whose every move sits between the draw and the reveal", () => {
    expect(sealedProblem(trailOf([ev("Started", 10), ev("JobRun", 11), ev("Tailed", 11), walked(14)], 2))).toBeUndefined();
  });

  it("flags moves outside the sealed window and missing ends", () => {
    expect(sealedProblem(trailOf([ev("JobRun", 9), ev("Started", 10), walked(14)], 2))).toMatch(/before the draw/);
    expect(sealedProblem(trailOf([ev("Started", 10), walked(14), ev("Accused", 15)], 2))).toMatch(/after the reveal/);
    expect(sealedProblem(trailOf([ev("Started", 10)], 2))).toMatch(/missing/);
  });

  it("reads the reveal in the contract's order and catches a doctored record", () => {
    const w = walked(20);
    const hs = revealHandlesOf(w);
    expect(hs).toEqual([H(1), H(2), H(3), H(4), H(5)]);
    const fresh = revealFromClears(hs, { [H(1)]: 900n, [H(2)]: 3n, [H(3)]: 1n, [H(4)]: 255n, [H(5)]: 255n });
    expect(fresh).toEqual({ payout: 900, snitch: 3, heat: 1, skimmer: 255, second: 255 });
    expect(mismatches({ payout: 900, snitch: 3, heat: 1, skimmer: 255, second: 255, bag: 900 }, fresh)).toEqual([]);
    expect(mismatches({ payout: 900, snitch: 4, heat: 1, skimmer: 255, second: 255 }, fresh)).toEqual(["snitch"]);
  });

  it("counts runs dropped without settling, not the one in progress", () => {
    expect(droppedRuns(10, 9, 1)).toBe(0); // run 10 is still being played
    expect(droppedRuns(10, 9, 3)).toBe(1); // the latest run settled, so one earlier run was dropped
    expect(droppedRuns(12, 9, 1)).toBe(2);
    expect(droppedRuns(1, 1, 3)).toBe(0);
  });
});
