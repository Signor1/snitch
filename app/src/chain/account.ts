import type { Address } from "viem";
import { create } from "zustand";
import { useSnitch } from "../game/store";
import { useProfile } from "../settings/store";
import { createPasskey, PasskeyError, signInWithPasskey, type PasskeyProblem } from "./passkey";
import { merge, packClues, packStars, PROFILE, readSave, writeSave } from "./profile";
import { useChain } from "./store";
import { clearGameKey, gameAccount, hasGameKey, setGameKey } from "./wallet";

// The game key changed: a connected game wallet must follow it, or moves would go out from the old address.
function followKey(signedOut = false) {
  const c = useChain.getState();
  if (c.wallet?.kind !== "game") return;
  c.disconnect();
  if (!signedOut) void c.connect("game");
}

// Who is playing. "passkey": the wallet comes from a passkey and follows the player to any device.
// "device": a key kept on this device only (browsers without passkey support, or the player's choice).
// "none": nobody has signed in on this device yet.

export type AccountKind = "none" | "device" | "passkey";

interface AccountState {
  kind: AccountKind;
  address?: Address;
  busy?: "create" | "signin";
  problem?: PasskeyProblem;
  error?: string;
  /** "saved" once this device's save matches the one on chain. */
  cloud: "off" | "saving" | "saved" | "offline";
  /** Makes a passkey and the account it holds. */
  create(name: string): Promise<boolean>;
  /** Signs in with an existing passkey and loads the save. Returns whether a save was found. */
  signIn(): Promise<"found" | "empty" | "failed">;
  /** Plays on this device only, without a passkey. */
  useDevice(): void;
  signOut(): void;
}

const MARK = "snitch:account";
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

function initial(): Pick<AccountState, "kind" | "address"> {
  if (!hasGameKey()) return { kind: "none" };
  // A key from before accounts existed is a device account.
  const kind = read(MARK) === "passkey" ? "passkey" : "device";
  return { kind, address: gameAccount().address };
}

/** The save as this device has it. */
function local() {
  const p = useProfile.getState().identity;
  const g = useSnitch.getState();
  const stars: Record<number, number> = {};
  for (const [c, v] of Object.entries(g.progress)) if (v?.stars) stars[Number(c)] = v.stars;
  return { identity: p, stars, clues: g.evidence };
}

let applying = false;
/** Folds a save from the chain into this device: names from the chain, progress from both. */
function apply(save: NonNullable<Awaited<ReturnType<typeof readSave>>>) {
  applying = true;
  try {
    const here = local();
    useProfile.getState().setIdentity({ boss: save.boss, crew: save.crew, look: save.look, tag: save.tag });
    const both = merge({ stars: here.stars, clues: here.clues }, save);
    const g = useSnitch.getState();
    const progress = { ...g.progress };
    for (const [c, s] of Object.entries(both.stars)) progress[Number(c)] = { stars: s, best: progress[Number(c)]?.best ?? 0 };
    useSnitch.setState({ progress, evidence: both.clues });
    write("snitch:progress", JSON.stringify(progress));
    write("snitch:evidence", JSON.stringify(both.clues));
  } finally {
    applying = false;
  }
}

export const useAccount = create<AccountState>((set, get) => ({
  ...initial(),
  cloud: "off",

  async create(name) {
    set({ busy: "create", problem: undefined, error: undefined });
    try {
      const { key } = await createPasskey(name);
      setGameKey(key);
      followKey();
      write(MARK, "passkey");
      set({ kind: "passkey", address: gameAccount().address, busy: undefined });
      return true;
    } catch (e) {
      const p = e instanceof PasskeyError ? e.problem : "failed";
      set({ busy: undefined, problem: p, error: (e as Error).message });
      return false;
    }
  },

  async signIn() {
    set({ busy: "signin", problem: undefined, error: undefined });
    try {
      const { key } = await signInWithPasskey();
      setGameKey(key);
      followKey();
      write(MARK, "passkey");
      const address = gameAccount().address;
      set({ kind: "passkey", address });
      const save = await readSave(address).catch(() => undefined);
      if (save) apply(save);
      set({ busy: undefined, cloud: save ? "saved" : get().cloud });
      return save ? "found" : "empty";
    } catch (e) {
      const p = e instanceof PasskeyError ? e.problem : "failed";
      set({ busy: undefined, problem: p, error: (e as Error).message });
      return "failed";
    }
  },

  useDevice() {
    // gameAccount() makes and keeps a fresh key on first use
    write(MARK, "device");
    set({ kind: "device", address: gameAccount().address, problem: undefined, error: undefined });
  },

  signOut() {
    clearGameKey();
    followKey(true);
    write(MARK, null);
    // this device forgets the player; a passkey account comes back with the passkey
    for (const k of ["snitch:progress", "snitch:evidence"]) write(k, null);
    useSnitch.setState({ progress: {}, evidence: [] });
    useProfile.setState({ identity: undefined });
    write("snitch:profile", JSON.stringify({ settings: useProfile.getState().settings }));
    set({ kind: "none", address: undefined, cloud: "off" });
  },
}));

// ---- sync -----------------------------------------------------------------------------------------
// Writes the save a few seconds after it changes: a new name, a chapter's stars, a clue. One gasless
// transaction each time, and only when something new would actually be stored.

let timer: ReturnType<typeof setTimeout> | undefined;
let last = "";
const signature = () => {
  const l = local();
  const id = l.identity;
  return id ? JSON.stringify([id.boss, id.crew, id.look, id.tag, packStars(l.stars), packClues(l.clues).toString()]) : "";
};

async function push() {
  const a = useAccount.getState();
  const l = local();
  if (!PROFILE || a.kind === "none" || !l.identity) return;
  const sig = signature();
  if (sig === last) return;
  useAccount.setState({ cloud: "saving" });
  try {
    await writeSave({ ...l.identity, stars: l.stars, clues: l.clues });
    last = sig;
    useAccount.setState({ cloud: "saved" });
  } catch {
    // offline, or the paymaster said no: the save stays on this device and goes up next time
    useAccount.setState({ cloud: "offline" });
  }
}

const soon = () => {
  if (applying) return;
  clearTimeout(timer);
  timer = setTimeout(() => void push(), 2500);
};

let started = false;
/** Loads the save for a returning player and keeps the chain up to date from then on. */
export function startSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  useProfile.subscribe((s, p) => s.identity !== p.identity && soon());
  useSnitch.subscribe((s, p) => (s.progress !== p.progress || s.evidence !== p.evidence) && soon());
  useAccount.subscribe((s, p) => s.address !== p.address && soon());
  const a = useAccount.getState();
  if (PROFILE && a.address)
    void readSave(a.address)
      .then((save) => {
        if (save) {
          apply(save);
          useAccount.setState({ cloud: "saved" });
        }
        soon();
      })
      .catch(() => useAccount.setState({ cloud: "offline" }));
}
