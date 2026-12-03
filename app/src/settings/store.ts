import { create } from "zustand";
import { audio } from "../fx/audio";

export type Quality = "low" | "medium" | "high";

export interface Identity {
  boss: string;
  /** Index into BOSS_LOOKS. */
  look: number;
  crew: string;
  /** Index into CREW_TAGS. */
  tag: number;
}

/** `tag` is the boss's colour (an index into CREW_TAGS): the neon over the hideout and the badge by your name. */
export const BOSS_LOOKS = [
  { name: "The Don", line: "Old money. Older grudges.", seed: 11, model: "boss", photo: "/art/looks/don.webp", tag: 1 },
  { name: "The Widow", line: "Inherited the business. Improved it.", seed: 6, model: "boss_widow", photo: "/art/looks/widow.webp", tag: 3 },
  { name: "The Kid", line: "Too young to be this careful.", seed: 9, model: "boss_kid", photo: "/art/looks/kid.webp", tag: 0 },
  { name: "The Ghost", line: "No record. No photo. No mercy.", seed: 12, model: "boss_ghost", photo: "/art/looks/ghost.webp", tag: 2 },
] as const;
export const CREW_TAGS = [
  { name: "Cyan", color: "#00e5ff" },
  { name: "Violet", color: "#9d5cff" },
  { name: "Bone", color: "#ece6f7" },
  { name: "Signal", color: "#ff2d6f" },
];

export interface Settings {
  volume: number;
  quality: Quality;
  reduceMotion: boolean;
  largeText: boolean;
  /** Ash's tutorial in the prologue and the one-time tips. */
  tutorial: boolean;
}

interface State {
  identity?: Identity;
  settings: Settings;
  /** The look being tried on, before it's saved: the hideout shows it. */
  preview?: number;
  setPreview(look?: number): void;
  setIdentity(i: Identity): void;
  set(p: Partial<Settings>): void;
}

const KEY = "snitch:profile";
const defaults: Settings = { volume: 0.8, quality: "high", reduceMotion: false, largeText: false, tutorial: true };

function load(): Pick<State, "identity" | "settings"> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { identity: v.identity, settings: { ...defaults, ...v.settings } };
  } catch {
    return { settings: defaults };
  }
}
function save(s: Pick<State, "identity" | "settings">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ identity: s.identity, settings: s.settings }));
  } catch {
    /* private mode */
  }
}
/** Applies settings that live outside React. */
function apply(s: Settings) {
  audio.setVolume(s.volume);
  if (typeof document === "undefined") return;
  // relative to the screen's own size (smaller on phones), not a fixed size
  document.documentElement.style.fontSize = s.largeText ? (matchMedia("(max-width: 639px)").matches ? "100%" : "112.5%") : "";
  document.documentElement.classList.toggle("calm", s.reduceMotion);
}

export const useProfile = create<State>((set, get) => ({
  ...load(),
  setPreview(preview) {
    set({ preview });
  },
  setIdentity(identity) {
    set({ identity, preview: undefined });
    save(get());
  },
  set(p) {
    const settings = { ...get().settings, ...p };
    set({ settings });
    save(get());
    apply(settings);
  },
}));

apply(useProfile.getState().settings);
