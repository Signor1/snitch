import { useMemo } from "react";
import { bake, ball, block, box, cyl, MATERIAL, type Kind, type Part } from "./kit";
import type { HideoutKind } from "./themes";

// Wall dressing for every venue, by chapter. The venue's own counter, cases or safe stay where the crew's
// moves expect them; what hangs on the walls says which part of town you're in, so the same kind of shop
// never looks the same in two chapters. Venue room space: back wall z = -3.5, left wall x = -5.3, both
// 3.6 m high. Everything here is on a wall or the ceiling, never on the floor the crew walks.

const BACK = -3.47;
const LEFT = -5.27;
const onBack = (x: number, y: number, w: number, h: number, c: string, kind?: Kind): Part => box(w, h, 0.05, [x, y, BACK], c, { kind });
const onLeft = (z: number, y: number, w: number, h: number, c: string, kind?: Kind): Part => box(0.05, h, w, [LEFT, y, z], c, { kind });
const frame = (x: number, y: number, w: number, h: number, edge: string, inner: string, kind: Kind = "solid"): Part[] => [onBack(x, y, w + 0.12, h + 0.12, edge), box(w, h, 0.06, [x, y, BACK + 0.02], inner, { kind })];

const DECOR: Record<HideoutKind, () => Part[]> = {
  // the old harbour: planks, a net, a lifebuoy, a ship's lamp
  boathouse: () => [
    ...[...Array(10)].map((_, i) => onBack(-5 + i * 1.1, 1.8, 1.05, 3.6, i % 2 ? "#6a4a30" : "#5a3e28")),
    onLeft(0, 2.2, 3.2, 1.6, "#3a4a3a"),
    cyl(0.35, 0.35, 0.1, [-3.2, 2.3, BACK + 0.06], "#e8e0d0", { r: [Math.PI / 2, 0, 0], seg: 14 }),
    ...[0, 1, 2, 3].map((i) => box(0.12, 0.12, 0.11, [-3.2 + Math.cos((i * Math.PI) / 2) * 0.35, 2.3 + Math.sin((i * Math.PI) / 2) * 0.35, BACK + 0.07], "#c8302a")),
    ball(0.12, [-1.2, 2.8, BACK + 0.2], "#ffc27a", { kind: "glow" }),
  ],
  // the old town: brick piers and beer neon
  bar: () => [
    ...[-4.6, -2.6, -0.6].map((x) => block(0.5, 3.6, 0.15, [x, 0, BACK + 0.05], "#7a3a2c")),
    box(1.2, 0.35, 0.04, [-3.6, 2.7, BACK + 0.08], "#ffb347", { kind: "glow" }),
    box(0.9, 0.3, 0.04, [-1.6, 2.2, BACK + 0.08], "#3dff8a", { kind: "glow" }),
    onLeft(0.5, 2.4, 1.6, 0.9, "#ff2d6f", "glow"),
  ],
  // uptown: marble panels and lit art
  loft: () => [
    ...[-4.4, -2.0].flatMap((x, i) => frame(x, 2.0, 1.4, 1.0, "#c9a227", i ? "#3a8aff" : "#ff8a5a", "glow")),
    ...[-5.0, -3.2, -0.8].map((x) => block(0.3, 3.6, 0.2, [x, 0, BACK + 0.08], "#e8e4dc")),
    ...[-1.5, 1.5].map((z) => onLeft(z, 2.0, 1.2, 0.9, "#e8e0ff", "glow")),
  ],
  // the docks: corrugated sheets, hazard stripes, a bay number
  warehouse: () => [
    ...[...Array(12)].map((_, i) => onBack(-5.2 + i * 0.5, 1.8, 0.25, 3.6, i % 2 ? "#3a5a6a" : "#2e4a58")),
    ...[...Array(8)].map((_, i) => box(0.4, 0.15, 0.06, [-5 + i * 0.5, 0.3, BACK + 0.05], i % 2 ? "#111" : "#ffc23d", { r: [0, 0, 0.6] })),
    onLeft(0, 2.6, 1.4, 1.0, "#ffa23a", "glow"),
  ],
  // casino row: red drapes and gilt frames
  basement: () => [
    ...[-5.0, -3.0, -1.0].map((x) => block(0.9, 3.4, 0.12, [x, 0.1, BACK + 0.05], "#7a1020")),
    ...frame(-4.0, 2.2, 0.8, 1.0, "#c9a227", "#2a0f1a"),
    ...frame(-2.0, 2.2, 0.8, 1.0, "#c9a227", "#14532d"),
    box(5.6, 0.12, 0.08, [-2.6, 3.4, BACK + 0.06], "#ffc23d", { kind: "glow" }),
    onLeft(0, 2.4, 2.4, 0.4, "#ffc23d", "glow"),
  ],
  // the riverside: wall tiles and a green neon strip
  laundry: () => [
    ...[...Array(10)].flatMap((_, i) => [0, 1, 2, 3].map((j) => onBack(-5 + i * 0.55, 0.4 + j * 0.55, 0.5, 0.5, (i + j) % 2 ? "#c8f0e0" : "#a8d8cc"))),
    box(5.6, 0.06, 0.06, [-2.6, 2.6, BACK + 0.05], "#3dff8a", { kind: "glow" }),
    onLeft(-1, 2.2, 1.6, 0.8, "#00e5ff", "glow"),
  ],
  // marina heights: tall windows on the night sky, gold trim
  penthouse: () => [
    ...[-4.4, -2.4, -0.4].flatMap((x) => [onBack(x, 2.0, 1.5, 2.6, "#2a1e4a", "glow"), ...[0, 1, 2].map((k) => box(0.06, 0.4 + k * 0.3, 0.06, [x - 0.5 + k * 0.5, 0.9 + k * 0.1, BACK + 0.05], "#ffd8f0", { kind: "glow" }))]),
    box(6, 0.08, 0.08, [-2.4, 3.35, BACK + 0.06], "#c9b27a"),
    onLeft(0.5, 2.0, 2.6, 2.4, "#3a2a6a", "glow"),
  ],
  // the parish: stone arches and stained glass
  crypt: () => [
    ...[-4.4, -1.6].flatMap((x, i) => [
      block(0.3, 3.0, 0.15, [x - 0.8, 0, BACK + 0.06], "#8a8478"),
      block(0.3, 3.0, 0.15, [x + 0.8, 0, BACK + 0.06], "#8a8478"),
      box(1.9, 0.3, 0.15, [x, 3.1, BACK + 0.06], "#8a8478"),
      ...[0, 1, 2, 3].map((k) => box(0.6, 0.6, 0.05, [x - 0.32 + (k % 2) * 0.64, 1.7 + Math.floor(k / 2) * 0.64, BACK + 0.03], ["#5a7aff", "#ff2d6f", "#ffc23d", "#3dff8a"][(k + i) % 4], { kind: "glow" })),
    ]),
    ...[...Array(4)].map((_, i) => ball(0.05, [LEFT + 0.15, 1.5, -2 + i * 1.2], "#ffcf8f", { kind: "glow" })),
  ],
  // mint square: steel panels, cameras, a cyan status rail
  garage: () => [
    ...[...Array(6)].map((_, i) => onBack(-5 + i * 1.0, 1.8, 0.96, 3.4, i % 2 ? "#8a9098" : "#a8b0b8")),
    ...[...Array(6)].map((_, i) => box(0.06, 0.06, 0.06, [-5 + i * 1.0, 3.2, BACK + 0.06], "#ff2a2a", { kind: "glow" })),
    box(6, 0.05, 0.05, [-2.5, 1.2, BACK + 0.06], "#00e5ff", { kind: "glow" }),
    onLeft(0, 2.4, 3.0, 0.08, "#00e5ff", "glow"),
  ],
  // the rooftops: posters and coloured light
  rooftop: () => [
    ...[-4.6, -3.4, -2.2, -1.0].map((x, i) => onBack(x, 2.0, 1.0, 1.4, ["#ff2d6f", "#00e5ff", "#9d5cff", "#ffc23d"][i], "glow")),
    onLeft(0, 2.2, 2.4, 1.4, "#ff2d6f", "glow"),
  ],
  // the night market: lanterns on a line and menu boards
  kiosk: () => [
    ...[...Array(9)].map((_, i) => ball(0.14, [-5 + i * 0.6, 3.1 - Math.sin((i / 8) * Math.PI) * 0.3, BACK + 0.4], i % 2 ? "#ff6a3a" : "#ffc23d", { kind: "glow" })),
    ...frame(-3.6, 2.0, 1.6, 0.8, "#3a1a10", "#ffe0a0", "glow"),
    onLeft(0, 2.2, 1.6, 0.8, "#ff6a3a", "glow"),
  ],
};

const cache = new Map<HideoutKind, ReturnType<typeof bake>>();

export function Decor({ kind }: { kind: HideoutKind }) {
  const geo = useMemo(() => {
    let g = cache.get(kind);
    if (!g) cache.set(kind, (g = bake(DECOR[kind](), { glow: 1.5 })));
    return g;
  }, [kind]);
  return <>{(["solid", "glow", "glass"] as Kind[]).map((k) => geo[k] && <mesh key={k} geometry={geo[k]} material={MATERIAL[k]} />)}</>;
}
