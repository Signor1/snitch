import { useMemo } from "react";
import * as THREE from "three";
import { bake, ball, block, box, cyl, type Part } from "./kit";
import type { Landmark as Kind } from "./themes";

// Each chapter has one thing on its skyline that no other chapter has: you know where you are at a
// glance. Drawn past the fog, as a silhouette against the sky, over the rooftops and at the street's end.

const solid = new THREE.MeshToonMaterial({ vertexColors: true, fog: false });
const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });

const D = "#1a1824";
const BUILD: Record<Kind, () => Part[]> = {
  lighthouse: () => [
    cyl(2.2, 3.2, 22, [0, 11, 0], "#d8d0c4", { seg: 12 }),
    ...[4, 10, 16].map((y) => cyl(2.4 - y * 0.03, 2.6 - y * 0.03, 2.4, [0, y, 0], "#a8302a", { seg: 12 })),
    cyl(2.6, 2.6, 0.6, [0, 22.3, 0], D, { seg: 12 }),
    cyl(1.6, 1.6, 2.4, [0, 23.8, 0], "#fff2c0", { kind: "glow", seg: 12 }),
    cyl(0.2, 2.0, 1.6, [0, 25.8, 0], D, { seg: 12 }),
    block(18, 1.2, 4, [-8, 0, 0], "#3a3430"),
  ],
  watertower: () => [
    ...[-2, 2].flatMap((x) => [-2, 2].map((z) => block(0.4, 14, 0.4, [x, 0, z], D))),
    cyl(4, 4, 6, [0, 17, 0], "#5a3a2a", { seg: 14 }),
    cyl(0.3, 4.4, 3, [0, 21.5, 0], "#3a2a22", { seg: 14 }),
    box(5, 1.2, 0.2, [0, 17, 4.05], "#ff2d6f", { kind: "glow" }),
    ball(0.4, [0, 23.2, 0], "#ff2a2a", { kind: "glow" }),
  ],
  towers: () =>
    [[-9, 34, 7], [0, 48, 8], [10, 40, 7]].flatMap(([x, h, w]) => [
      block(w, h, w, [x, 0, 0], "#1e2638"),
      ...[...Array(Math.floor(h / 3))].map((_, i) => box(w + 0.05, 0.4, w + 0.05, [x, 2 + i * 3, 0], i % 3 ? "#3a4a6a" : "#cfe6ff", { kind: i % 3 ? "solid" : "glow" })),
      ball(0.5, [x, h + 1, 0], "#ff2a2a", { kind: "glow" }),
    ]),
  cranes: () =>
    [-8, 8].flatMap((x, k) => [
      block(1.2, 26, 1.2, [x, 0, 0], "#c8502a"),
      box(1, 1, 30, [x, 26, k ? 6 : -6], "#c8502a"),
      box(0.15, 14, 0.15, [x, 19, k ? 16 : -16], "#3a3a3a"),
      block(3, 2.5, 3, [x, 26, k ? -6 : 6], "#3a3a3a"),
      ball(0.4, [x, 27.2, k ? 21 : -21], "#ff2a2a", { kind: "glow" }),
      ...[0, 1, 2].map((i) => block(6, 2.6, 2.4, [x + (k ? 5 : -5), i * 2.6, 0], ["#2a6a8a", "#a83a2a", "#c8a02a"][(i + k) % 3])),
    ]),
  casino: () => [
    block(16, 14, 10, [0, 0, 0], "#2a0f1a"),
    cyl(6, 6, 4, [0, 16, 0], "#3a1a2a", { seg: 16 }),
    ball(6, [0, 18, 0], "#c9a227", { s: [1, 0.6, 1] }),
    block(2, 22, 2, [10, 0, 2], D),
    box(7, 10, 0.6, [10, 24, 2], "#ffc23d", { kind: "glow" }),
    box(6, 2, 0.7, [10, 24, 2], "#ff2d6f", { kind: "glow" }),
    ...[...Array(8)].map((_, i) => ball(0.5, [-7 + i * 2, 14.5, 5.2], "#ffe08a", { kind: "glow" })),
  ],
  bridge: () => [
    ...[-14, 14].flatMap((x) => [block(2, 30, 2, [x, 0, -2], D), block(2, 30, 2, [x, 0, 2], D), box(2, 2, 6, [x, 26, 0], D)]),
    box(60, 1.2, 6, [0, 12, 0], "#2a2a34"),
    ...[...Array(13)].map((_, i) => box(0.12, 0.12, 0.12, [-30 + i * 5, 13, 3], "#3dff8a", { kind: "glow" })),
    ...[-1, 1].flatMap((s) => [box(17, 0.2, 0.2, [s * 7, 19, 2], "#5a5a6a", { r: [0, 0, s * 0.62] }), box(17, 0.2, 0.2, [s * 21, 19, 2], "#5a5a6a", { r: [0, 0, -s * 0.62] })]),
  ],
  club: () => [
    block(18, 16, 10, [0, 0, 0], "#1a1028"),
    ...[3, 7, 11, 15].map((y, i) => box(18.1, 0.5, 10.1, [0, y, 0], i % 2 ? "#ff4ad8" : "#c9b27a", { kind: "glow" })),
    block(6, 20, 6, [12, 0, 0], "#e8e0d8"),
    box(5, 3, 0.4, [12, 22, 3], "#ff4ad8", { kind: "glow" }),
  ],
  spire: () => [
    block(10, 10, 16, [0, 0, 0], "#5a5448"),
    box(10.4, 1.4, 16.4, [0, 10, 0], "#3a3430", { r: [0, 0, 0] }),
    block(5, 16, 5, [0, 0, 9], "#6a6458"),
    cyl(0.1, 3.6, 14, [0, 23, 9], "#3a3430", { seg: 4 }),
    cyl(1.4, 1.4, 0.3, [0, 13, 11.6], "#ffcf8f", { kind: "glow", r: [Math.PI / 2, 0, 0], seg: 16 }),
    box(0.3, 2.4, 0.3, [0, 31, 9], "#ffcf8f", { kind: "glow" }),
    box(1.4, 0.3, 0.3, [0, 31.4, 9], "#ffcf8f", { kind: "glow" }),
  ],
  dome: () => [
    block(26, 3, 12, [0, 0, 0], "#c8c4b8"),
    ...[...Array(8)].map((_, i) => cyl(0.7, 0.8, 10, [-10.5 + i * 3, 8, 5], "#e8e4d8", { seg: 10 })),
    block(26, 2, 12, [0, 13, 0], "#c8c4b8"),
    cyl(5, 6, 4, [0, 17, 0], "#a8a498", { seg: 18 }),
    ball(6, [0, 21, 0], "#7a9a8a", { s: [1, 0.85, 1] }),
    box(26, 0.3, 0.3, [0, 15.2, 6.1], "#00e5ff", { kind: "glow" }),
    ...[-12, 12].map((x) => box(0.4, 16, 0.4, [x, 8, 6.2], "#00e5ff", { kind: "glow" })),
  ],
  billboards: () =>
    [[-12, 18, "#ff2d6f"], [0, 26, "#00e5ff"], [12, 20, "#9d5cff"]].flatMap(([x, y, c]) => [
      block(0.6, y as number, 0.6, [x as number, 0, 0], D),
      box(10, 5, 0.5, [x as number, (y as number) + 2, 0], "#141020"),
      box(9.4, 4.4, 0.55, [x as number, (y as number) + 2, 0], c as string, { kind: "glow" }),
    ]),
  market: () => [
    ...[-12, -4, 4, 12].flatMap((x, i) => [block(7, 3.2, 5, [x, 0, 0], ["#7a2a1a", "#c8902a", "#2a6a4a", "#a8402a"][i]), box(7.6, 0.4, 6, [x, 3.6, 0.4], ["#ffc23d", "#ff6a3a", "#3dff8a", "#ffe0a0"][i], { r: [0.25, 0, 0] })]),
    ...[...Array(16)].map((_, i) => ball(0.3, [-15 + i * 2, 6 + Math.sin(i) * 0.4, 3], i % 2 ? "#ff6a3a" : "#ffc23d", { kind: "glow" })),
    block(4, 18, 4, [0, 0, -8], D),
    box(6, 3, 0.4, [0, 19, -6], "#ff6a3a", { kind: "glow" }),
  ],
};

const cache = new Map<Kind, ReturnType<typeof bake>>();

/** Over the rooftops behind the mark, and again at the far end of the street. */
export function Landmark({ kind }: { kind: Kind }) {
  const geo = useMemo(() => {
    let g = cache.get(kind);
    if (!g) cache.set(kind, (g = bake(BUILD[kind](), { glow: 1.8 })));
    return g;
  }, [kind]);
  // where the street's cameras look: down the street both ways, and over the roofs behind the mark
  const spots: [number, number, number, number, number][] = [
    [10, 0, 64, Math.PI, 1.3],
    [-8, 0, -60, 0, 1.2],
    [40, 0, 4, -Math.PI / 2, 1],
  ];
  return (
    <>
      {spots.map(([x, y, z, r, s], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, r, 0]} scale={s}>
          {geo.solid && <mesh geometry={geo.solid} material={solid} />}
          {geo.glow && <mesh geometry={geo.glow} material={glow} />}
        </group>
      ))}
    </>
  );
}
