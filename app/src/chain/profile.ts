import type { Abi, Address } from "viem";
import profileAbi from "./abi/SnitchProfile.json";
import addresses from "./abi/addresses.json";
import { gameWallet, publicClient } from "./wallet";

// The player's save lives in SnitchProfile, keyed by their wallet: names, look, practice stars and clues.
// Device settings (volume, quality, text size) stay on the device. Best scores and daily records too.

const abi = profileAbi as Abi;
const A = (addresses as Record<string, Record<string, string | number | undefined>>)["11155111"];
/** Missing until contracts/deploy/04_profile.ts has run on Sepolia: then saves stay on the device. */
export const PROFILE = A?.SnitchProfile as Address | undefined;

export interface Save {
  boss: string;
  crew: string;
  look: number;
  tag: number;
  /** Chapter id -> stars (0-3). */
  stars: Record<number, number>;
  /** Clue ids, "chapter:job". */
  clues: string[];
  /** Seconds since 1970; 0 for a wallet that has never saved. */
  updated: number;
}

const CHAPTERS = 16;

export function packStars(stars: Record<number, number>): number {
  let v = 0;
  for (const [c, s] of Object.entries(stars)) {
    const ch = Number(c);
    if (ch >= 0 && ch < CHAPTERS) v |= Math.max(0, Math.min(3, s)) << (2 * ch);
  }
  return v >>> 0;
}
export function unpackStars(v: number): Record<number, number> {
  const out: Record<number, number> = {};
  for (let c = 0; c < CHAPTERS; c++) {
    const s = (v >>> (2 * c)) & 3;
    if (s) out[c] = s;
  }
  return out;
}
export function packClues(ids: string[]): bigint {
  let v = 0n;
  for (const id of ids) {
    const [c, j] = id.split(":").map(Number);
    if (Number.isInteger(c) && Number.isInteger(j) && c >= 0 && c < 16 && j >= 0 && j < 8) v |= 1n << BigInt(c * 8 + j);
  }
  return v;
}
export function unpackClues(v: bigint): string[] {
  const out: string[] = [];
  for (let b = 0; b < 128; b++) if ((v >> BigInt(b)) & 1n) out.push(`${Math.floor(b / 8)}:${b % 8}`);
  return out;
}

/** The save on chain for a wallet, or undefined if it has none (or profiles aren't deployed). */
export async function readSave(address: Address): Promise<Save | undefined> {
  if (!PROFILE) return undefined;
  const p = (await publicClient().readContract({ address: PROFILE, abi, functionName: "profileOf", args: [address] })) as {
    boss: string;
    crew: string;
    look: number;
    tag: number;
    stars: number;
    clues: bigint;
    updated: bigint;
  };
  if (!p.updated) return undefined;
  return { boss: p.boss, crew: p.crew, look: Number(p.look), tag: Number(p.tag), stars: unpackStars(Number(p.stars)), clues: unpackClues(p.clues), updated: Number(p.updated) };
}

/** Writes the whole save. Gasless: the paymaster pays, through the game wallet. */
export async function writeSave(s: Pick<Save, "boss" | "crew" | "look" | "tag" | "stars" | "clues">) {
  if (!PROFILE) return;
  const { moverFor } = await import("./tx");
  await moverFor(gameWallet()).send(PROFILE, abi, "saveAll", [s.boss, s.crew, s.look, s.tag, packStars(s.stars), packClues(s.clues)], () => {});
}

/** Best of both: the highest stars per chapter and every clue either side has. */
export function merge(a: Pick<Save, "stars" | "clues">, b: Pick<Save, "stars" | "clues">) {
  const stars: Record<number, number> = { ...a.stars };
  for (const [c, s] of Object.entries(b.stars)) stars[Number(c)] = Math.max(stars[Number(c)] ?? 0, s);
  return { stars, clues: [...new Set([...a.clues, ...b.clues])] };
}
