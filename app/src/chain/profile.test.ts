import { privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vitest";
import { keyFromSecret } from "./passkey";
import { merge, packClues, packStars, unpackClues, unpackStars } from "./profile";

describe("the save's packing", () => {
  it("packs stars two bits a chapter and back", () => {
    const stars = { 0: 1, 1: 3, 2: 2, 8: 3 };
    expect(unpackStars(packStars(stars))).toEqual(stars);
    // matches the contract's layout: chapter 0 lowest
    expect(packStars({ 0: 1, 1: 3 })).toBe(1 | (3 << 2));
  });

  it("keeps stars between 0 and 3 and ignores chapters it can't store", () => {
    expect(unpackStars(packStars({ 0: 7, 1: -2, 20: 3 }))).toEqual({ 0: 3 });
  });

  it("packs clue ids into bits and back", () => {
    const clues = ["0:0", "1:5", "2:6", "8:7"];
    expect(unpackClues(packClues(clues)).sort()).toEqual([...clues].sort());
    expect(packClues(["8:7"])).toBe(1n << 71n);
    expect(packClues(["nonsense", "1:9", "-1:0"])).toBe(0n);
  });

  it("merges two saves without losing anything", () => {
    const m = merge({ stars: { 0: 3, 1: 1 }, clues: ["0:0"] }, { stars: { 1: 2, 2: 1 }, clues: ["0:0", "1:3"] });
    expect(m.stars).toEqual({ 0: 3, 1: 2, 2: 1 });
    expect(m.clues.sort()).toEqual(["0:0", "1:3"]);
  });
});

describe("a passkey's wallet", () => {
  it("is the same wallet every time for the same passkey secret", () => {
    const secret = new Uint8Array(32).fill(7);
    expect(keyFromSecret(secret)).toBe(keyFromSecret(secret.slice()));
    expect(privateKeyToAccount(keyFromSecret(secret)).address).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });

  it("is a different wallet for a different passkey", () => {
    expect(keyFromSecret(new Uint8Array(32).fill(1))).not.toBe(keyFromSecret(new Uint8Array(32).fill(2)));
  });
});
