import { useSnitch } from "../game/store";
import { DAILY_ID, ENDLESS_ID } from "../game/modes";

// One look per chapter: its own part of town, its own hideout, its own weather and light. Nothing is
// shared between two chapters, so every chapter is a new place. Jobs inside a chapter still get their
// own street (seeded by the job's name) within that chapter's district.

export type Weather = "rain" | "snow" | "fog" | "clear" | "drizzle";
export type Landmark = "lighthouse" | "watertower" | "towers" | "cranes" | "casino" | "bridge" | "club" | "spire" | "dome" | "billboards" | "market";
export type HideoutKind = "boathouse" | "bar" | "loft" | "warehouse" | "basement" | "laundry" | "penthouse" | "crypt" | "garage" | "rooftop" | "kiosk";

export interface Theme {
  /** Shown in the story crawl and the HUD. */
  place: string;
  hideoutName: string;
  sky: string;
  fog: [string, number, number];
  /** Sky fill: top, ground, strength. */
  hemi: [string, string, number];
  key: string;
  rim: string;
  /** The practical light in whichever set the camera is in. */
  lamp: string;
  weather: Weather;
  landmark: Landmark;
  street: {
    walls: string[];
    trim: string;
    floors: [number, number];
    road: string;
    pave: string;
    signs: string[];
    tones: string[];
    /** Yards and fences instead of shopfronts. */
    yards?: boolean;
    /** Lit-window colours. */
    windows: string[];
  };
  hideout: { kind: HideoutKind; wall: string; side: string; floor: string; rug: [string, string]; neon: string };
  /** Multiplied over every venue's own colours, so the same kind of shop looks different per chapter. */
  interior: { wall: string; floor: string };
}

export const THEMES: Record<number, Theme> = {
  0: {
    place: "The old harbour, ten years ago",
    hideoutName: "Ash's boathouse",
    sky: "#1a1620",
    fog: ["#3a3240", 6, 30],
    hemi: ["#d8b48a", "#2a1e18", 1.2],
    key: "#ffcf96",
    rim: "#5aa0b8",
    lamp: "#ffc27a",
    weather: "fog",
    landmark: "lighthouse",
    street: { walls: ["#6b4a36", "#5a5048", "#7a5a40"], trim: "#2a2018", floors: [1, 2], road: "#3a3430", pave: "#5a524a", signs: ["NETS", "BAIT", "PIER 3", "ROPE & TACKLE"], tones: ["#ffb347", "#5ad1ff"], yards: true, windows: ["#ffcf8a", "#ffb060"] },
    hideout: { kind: "boathouse", wall: "#5a3e2a", side: "#4a3424", floor: "#6a4a30", rug: ["#2e4a5a", "#c8a060"], neon: "#ffb347" },
    interior: { wall: "#d8b890", floor: "#c8a880" },
  },
  1: {
    place: "Coal Street, the old town",
    hideoutName: "The back room of the Lucky Seven bar",
    sky: "#0d0818",
    fog: ["#1c1030", 9, 38],
    hemi: ["#b9a8ff", "#1a1024", 1.3],
    key: "#ffd9a8",
    rim: "#8a4dff",
    lamp: "#ffb46b",
    weather: "rain",
    landmark: "watertower",
    street: { walls: ["#8a3f30", "#6a3a30", "#a8907a", "#5a3a36"], trim: "#2a2224", floors: [2, 4], road: "#25232c", pave: "#55535c", signs: ["LIQUOR", "24 HR", "DINER", "CHECKS CASHED", "LAUNDRY"], tones: ["#00e5ff", "#9d5cff", "#ff2d6f", "#ffb347"], windows: ["#ffd9a0", "#ffe9c9", "#ffc680"] },
    hideout: { kind: "bar", wall: "#4a2a2a", side: "#5a3030", floor: "#5a4636", rug: ["#4a1418", "#b08a4a"], neon: "#9d5cff" },
    interior: { wall: "#ffffff", floor: "#ffffff" },
  },
  2: {
    place: "Uptown, among the glass towers",
    hideoutName: "A loft above an empty gallery",
    sky: "#0a1428",
    fog: ["#16243e", 12, 46],
    hemi: ["#cfe4ff", "#141c2a", 1.5],
    key: "#eef4ff",
    rim: "#3a8aff",
    lamp: "#e8f0ff",
    weather: "clear",
    landmark: "towers",
    street: { walls: ["#3a4258", "#8a8e96", "#2c3242", "#b8bcc4"], trim: "#1a1e28", floors: [4, 7], road: "#22262e", pave: "#7a7e88", signs: ["HOTEL", "GALLERY", "VALET", "OPERA", "BRASSERIE"], tones: ["#ffffff", "#00e5ff", "#ffc23d"], windows: ["#e8f0ff", "#cfe6ff", "#fff2d8"] },
    hideout: { kind: "loft", wall: "#c8c4bc", side: "#a8a49c", floor: "#8a6a4a", rug: ["#e8e4dc", "#2a2a30"], neon: "#00e5ff" },
    interior: { wall: "#e0e8ff", floor: "#e8ecf4" },
  },
  3: {
    place: "The docks, where the fog never lifts",
    hideoutName: "Warehouse 9, behind the fish market",
    sky: "#101a1c",
    fog: ["#2a3a3c", 5, 26],
    hemi: ["#9ab8b8", "#141a1a", 1.2],
    key: "#ffb060",
    rim: "#4ad8c8",
    lamp: "#ffa23a",
    weather: "fog",
    landmark: "cranes",
    street: { walls: ["#3a5a6a", "#7a3a2a", "#5a6470", "#2e4a3a"], trim: "#1c2224", floors: [1, 2], road: "#2a2e30", pave: "#4a5052", signs: ["BAY 4", "NO ENTRY", "FREIGHT", "GATE 2", "CUSTOMS"], tones: ["#ffa23a", "#ff2d6f", "#e8f0ff"], yards: true, windows: ["#ffb060", "#e8f0ff"] },
    hideout: { kind: "warehouse", wall: "#3a5a6a", side: "#2e4a58", floor: "#4a4e52", rug: ["#3a3020", "#c8902a"], neon: "#ffa23a" },
    interior: { wall: "#a8c8d0", floor: "#b8c0c4" },
  },
  4: {
    place: "The Strip, casino row",
    hideoutName: "A cellar under the Golden Anchor",
    sky: "#160a10",
    fog: ["#2a1018", 10, 40],
    hemi: ["#ffc8a0", "#200a10", 1.3],
    key: "#ffd28a",
    rim: "#ff2d6f",
    lamp: "#ffc23d",
    weather: "drizzle",
    landmark: "casino",
    street: { walls: ["#2a0f1a", "#4a1a2a", "#1a1a2a", "#5a3a1a"], trim: "#ffc23d", floors: [3, 5], road: "#1e1a1e", pave: "#4a3a40", signs: ["JACKPOT", "SLOTS", "LUCKY 8", "CASH", "BUFFET"], tones: ["#ffc23d", "#ff2d6f", "#00e5ff", "#3dff8a"], windows: ["#ffc23d", "#ff8a5a", "#ffe9c9"] },
    hideout: { kind: "basement", wall: "#1f3a2c", side: "#183024", floor: "#3a2418", rug: ["#14532d", "#ffc23d"], neon: "#ffc23d" },
    interior: { wall: "#ffd8b0", floor: "#e8c8a8" },
  },
  5: {
    place: "Riverside, under the old bridge",
    hideoutName: "The back of an all-night laundrette",
    sky: "#0a1614",
    fog: ["#142a26", 8, 34],
    hemi: ["#a8ffd8", "#0e1a18", 1.2],
    key: "#d8fff0",
    rim: "#3dff8a",
    lamp: "#a8ffd8",
    weather: "rain",
    landmark: "bridge",
    street: { walls: ["#2e4a44", "#4a5a3a", "#5a4a3a", "#3a3a44"], trim: "#1a2422", floors: [2, 3], road: "#1e2624", pave: "#44504c", signs: ["PHARMACY", "FERRY", "NOODLES", "WASH & FOLD", "LOTTO"], tones: ["#3dff8a", "#00e5ff", "#ff2d6f"], windows: ["#a8ffd8", "#e8fff4", "#ffe9a8"] },
    hideout: { kind: "laundry", wall: "#a8d8cc", side: "#8ac0b4", floor: "#d8dcd8", rug: ["#2a4a44", "#d8fff0"], neon: "#3dff8a" },
    interior: { wall: "#c8f0e0", floor: "#d0e8e0" },
  },
  6: {
    place: "Marina Heights, where the new money lives",
    hideoutName: "A borrowed penthouse",
    sky: "#140a20",
    fog: ["#2a1840", 12, 46],
    hemi: ["#ffc8f0", "#1a0e24", 1.4],
    key: "#fff0f8",
    rim: "#ff4ad8",
    lamp: "#ffd8f0",
    weather: "snow",
    landmark: "club",
    street: { walls: ["#e8e0d8", "#3a2a4a", "#c8b8a8", "#2a2238"], trim: "#c9b27a", floors: [3, 6], road: "#2a2430", pave: "#8a8090", signs: ["BOUTIQUE", "CHAMPAGNE", "SPA", "VIP", "YACHT CLUB"], tones: ["#ff4ad8", "#ffffff", "#c9b27a"], windows: ["#fff0f8", "#ffd8a8", "#e8d8ff"] },
    hideout: { kind: "penthouse", wall: "#e8e0d8", side: "#d8d0c8", floor: "#f2efe8", rug: ["#2a2238", "#c9b27a"], neon: "#ff4ad8" },
    interior: { wall: "#f0e0ff", floor: "#f4ecf8" },
  },
  7: {
    place: "St Brendan's parish, at the blue hour",
    hideoutName: "The crypt under St Brendan's",
    sky: "#1a2448",
    fog: ["#2a3460", 10, 42],
    hemi: ["#a8b8ff", "#1a1a2a", 1.4],
    key: "#ffcf8f",
    rim: "#5a7aff",
    lamp: "#ffcf8f",
    weather: "drizzle",
    landmark: "spire",
    street: { walls: ["#a89a86", "#7a6a5a", "#8a3f30", "#b8a890"], trim: "#3a3028", floors: [2, 3], road: "#2a2a34", pave: "#6a6870", signs: ["BAKERY", "FLOWERS", "TAILOR", "CAFE", "CHAPEL"], tones: ["#ffcf8f", "#9d5cff", "#5a7aff"], windows: ["#ffcf8f", "#ffe0b0"] },
    hideout: { kind: "crypt", wall: "#6a6458", side: "#5a5448", floor: "#4a4640", rug: ["#3a1a2a", "#ffcf8f"], neon: "#ffcf8f" },
    interior: { wall: "#d8d0ff", floor: "#d0ccd8" },
  },
  8: {
    place: "Mint Square, the heart of Port Solace",
    hideoutName: "A garage two streets from the Mint",
    sky: "#05070c",
    fog: ["#0c1220", 10, 44],
    hemi: ["#a8c8ff", "#080a10", 1.3],
    key: "#e8f6ff",
    rim: "#00e5ff",
    lamp: "#d8f0ff",
    weather: "clear",
    landmark: "dome",
    street: { walls: ["#c8c4b8", "#a8a498", "#8a8a84", "#d8d4c8"], trim: "#5a5a54", floors: [3, 5], road: "#1e2024", pave: "#8a8a88", signs: ["MINT", "TREASURY", "COURTS", "ARCHIVE", "POST"], tones: ["#00e5ff", "#ffffff"], windows: ["#d8f0ff", "#ffffff"] },
    hideout: { kind: "garage", wall: "#2a2e34", side: "#22262c", floor: "#3a3c40", rug: ["#0c1a24", "#00e5ff"], neon: "#00e5ff" },
    interior: { wall: "#d8f4ff", floor: "#e0ecf0" },
  },
  [DAILY_ID]: {
    place: "The night market",
    hideoutName: "A noodle kiosk after closing",
    sky: "#120a0a",
    fog: ["#2a140e", 9, 36],
    hemi: ["#ffd0a0", "#1a0e0a", 1.3],
    key: "#ffe0b0",
    rim: "#ff6a3a",
    lamp: "#ffb060",
    weather: "clear",
    landmark: "market",
    street: { walls: ["#7a2a1a", "#c8902a", "#3a2a1a", "#a8402a"], trim: "#1a100a", floors: [1, 3], road: "#2a201c", pave: "#5a4a40", signs: ["NOODLES", "DUMPLINGS", "TEA", "KARAOKE", "PHONE FIX"], tones: ["#ff6a3a", "#ffc23d", "#3dff8a"], windows: ["#ffc080", "#ffe0a0"] },
    hideout: { kind: "kiosk", wall: "#a8402a", side: "#8a3020", floor: "#5a4a40", rug: ["#3a1a10", "#ffc23d"], neon: "#ff6a3a" },
    interior: { wall: "#ffd8c0", floor: "#f0d0c0" },
  },
  [ENDLESS_ID]: {
    place: "The rooftops, all night long",
    hideoutName: "A rooftop shed under the billboards",
    sky: "#08051a",
    fog: ["#1a0a3a", 12, 50],
    hemi: ["#c8a8ff", "#0a061a", 1.4],
    key: "#f0e0ff",
    rim: "#ff2d6f",
    lamp: "#d8b8ff",
    weather: "clear",
    landmark: "billboards",
    street: { walls: ["#2a1a4a", "#1a2a4a", "#3a1a3a", "#2a2a3a"], trim: "#9d5cff", floors: [4, 8], road: "#1a1628", pave: "#3a3450", signs: ["NEON", "ARCADE", "OPEN 24/7", "NIGHT BUS", "RECORDS"], tones: ["#ff2d6f", "#00e5ff", "#9d5cff", "#ffc23d"], windows: ["#d8b8ff", "#b8e8ff", "#ffb8d8"] },
    hideout: { kind: "rooftop", wall: "#3a2a5a", side: "#2a1e44", floor: "#3a3448", rug: ["#1a0a3a", "#ff2d6f"], neon: "#ff2d6f" },
    interior: { wall: "#e0d0ff", floor: "#e0d8f0" },
  },
};

export const themeOf = (chapter?: number) => THEMES[chapter ?? 1] ?? THEMES[1];

/** The theme of the chapter being played, or the menu's (chapter 1) when none is. */
export function useTheme() {
  return themeOf(useSnitch((s) => s.chapter?.id));
}
