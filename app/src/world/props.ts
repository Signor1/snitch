import { ball, block, box, cyl, plane, type Part } from "./kit";

// Every prop the sets use, built from primitives at real size (metres, standing on y = 0, facing +z).
// Names match the old scanned models so the sets didn't have to change where things go.

const STEEL = "#6b7078";
const DARK = "#26282d";
const WOOD = "#7a5232";
const WOOD_D = "#4e3420";
const CARD = "#b48a5a";
const LAMP = "#ffd9a0";

const wheel = (x: number, z: number, r = 0.33): Part[] => [cyl(r, r, 0.22, [x, r, z], "#141416", { r: [0, 0, Math.PI / 2], seg: 12 }), cyl(r * 0.55, r * 0.55, 0.23, [x, r, z], "#8a8e96", { r: [0, 0, Math.PI / 2], seg: 8 })];

/** A car body: lower shell in paint, a cabin, glass, lights, wheels. */
function car(len: number, w: number, h: number, cabin: { from: number; to: number; h: number }, o: { boxy?: boolean } = {}): Part[] {
  const half = len / 2;
  const clear = 0.28;
  const body = h - cabin.h;
  const cz = (cabin.from + cabin.to) / 2;
  const cl = cabin.to - cabin.from;
  return [
    block(w, body - clear, len, [0, clear, 0], "#888", { name: "paint" }),
    block(w * (o.boxy ? 0.98 : 0.86), cabin.h, cl, [0, body, cz], "#888", { name: "paint" }),
    box(w * (o.boxy ? 0.99 : 0.87), cabin.h * 0.62, cl * 0.92, [0, body + cabin.h * 0.52, cz], "#1d2530"),
    box(w * 0.98, 0.08, 0.06, [0, clear + 0.12, half + 0.01], DARK),
    box(w * 0.98, 0.08, 0.06, [0, clear + 0.12, -half - 0.01], DARK),
    box(0.22, 0.1, 0.03, [w * 0.36, clear + 0.32, half + 0.02], "#fff3d0", { kind: "glow", name: "lamp" }),
    box(0.22, 0.1, 0.03, [-w * 0.36, clear + 0.32, half + 0.02], "#fff3d0", { kind: "glow", name: "lamp" }),
    box(0.2, 0.08, 0.03, [w * 0.37, clear + 0.32, -half - 0.02], "#ff2a2a", { kind: "glow", name: "lamp" }),
    box(0.2, 0.08, 0.03, [-w * 0.37, clear + 0.32, -half - 0.02], "#ff2a2a", { kind: "glow", name: "lamp" }),
    ...wheel(w / 2 - 0.08, half * 0.62),
    ...wheel(-w / 2 + 0.08, half * 0.62),
    ...wheel(w / 2 - 0.08, -half * 0.62),
    ...wheel(-w / 2 + 0.08, -half * 0.62),
  ];
}

const shelves = (goods: boolean): Part[] => {
  const p: Part[] = [];
  for (const x of [-0.49, 0.49]) for (const z of [-0.21, 0.21]) p.push(block(0.03, 2, 0.03, [x, 0, z], STEEL));
  for (const y of [0.1, 0.6, 1.1, 1.6, 1.98]) p.push(block(1.0, 0.025, 0.45, [0, y, 0], "#80868e"));
  if (goods)
    for (let i = 0; i < 12; i++) {
      const y = [0.12, 0.62, 1.12, 1.62][i % 4];
      const x = -0.38 + Math.floor(i / 4) * 0.36;
      p.push(block(0.22, 0.24 + (i % 3) * 0.06, 0.3, [x, y, 0], ["#c2412f", "#e8c547", "#3b7dd8", "#5ab26a", "#e38a3a"][i % 5], { name: "goods" }));
    }
  return p;
};

export const PROPS: Record<string, () => Part[]> = {
  // ---- furniture ----
  round_table: () => [cyl(0.7, 0.7, 0.05, [0, 0.98, 0], WOOD, { seg: 20 }), cyl(0.06, 0.08, 0.93, [0, 0.47, 0], WOOD_D), cyl(0.35, 0.4, 0.04, [0, 0.02, 0], WOOD_D, { seg: 14 })],
  metal_desk: () => [block(2, 0.04, 0.95, [0, 0.75, 0], "#5b6068"), block(0.5, 0.72, 0.9, [-0.72, 0, 0], "#4a4f56"), block(0.04, 0.72, 0.9, [0.97, 0, 0], "#4a4f56"), box(0.3, 0.02, 0.02, [-0.72, 0.55, 0.46], "#9aa0a8")],
  chair_leather: () => [block(0.43, 0.08, 0.45, [0, 0.42, 0.05], "#3a2218"), block(0.43, 0.55, 0.08, [0, 0.42, -0.21], "#3a2218"), cyl(0.03, 0.03, 0.4, [0, 0.2, 0], DARK), cyl(0.22, 0.22, 0.03, [0, 0.02, 0], DARK, { seg: 5 })],
  chair_plastic: () => [block(0.5, 0.05, 0.5, [0, 0.42, 0], "#d8d8d4"), block(0.5, 0.42, 0.04, [0, 0.45, -0.24], "#d8d8d4"), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => block(0.03, 0.42, 0.03, [x * 0.22, 0, z * 0.22], "#c8c8c4")))],
  bar_stool: () => [cyl(0.18, 0.18, 0.06, [0, 0.85, 0], "#8a2a2a", { seg: 12 }), cyl(0.025, 0.025, 0.82, [0, 0.42, 0], "#a8adb4"), cyl(0.17, 0.17, 0.02, [0, 0.01, 0], "#a8adb4", { seg: 12 }), cyl(0.15, 0.15, 0.015, [0, 0.3, 0], "#a8adb4", { seg: 12 })],
  wooden_bench: () => [block(1.16, 0.05, 0.4, [0, 0.45, 0.05], WOOD), block(1.16, 0.35, 0.04, [0, 0.52, -0.17], WOOD), block(0.05, 0.45, 0.4, [-0.52, 0, 0.05], WOOD_D), block(0.05, 0.45, 0.4, [0.52, 0, 0.05], WOOD_D)],
  street_bench: () => [block(2.4, 0.05, 0.45, [0, 0.45, 0.05], "#5a3d26"), block(2.4, 0.3, 0.04, [0, 0.55, -0.2], "#5a3d26"), block(0.06, 0.45, 0.5, [-1.05, 0, 0.05], DARK), block(0.06, 0.45, 0.5, [1.05, 0, 0.05], DARK)],
  steel_shelves: () => shelves(false),
  shelf_with_goods: () => [...shelves(true), block(1.02, 0.3, 0.46, [0, 2.0, 0], "#c2412f", { name: "goods" })],
  // ---- containers ----
  wooden_crate: () => [block(0.8, 0.3, 0.53, [0, 0, 0], WOOD), box(0.82, 0.05, 0.55, [0, 0.27, 0], WOOD_D), box(0.82, 0.05, 0.55, [0, 0.04, 0], WOOD_D)],
  plastic_crate: () => [block(0.3, 0.26, 0.41, [0, 0, 0], "#2f6fb8")],
  cardboard_box: () => [block(0.39, 0.34, 0.52, [0, 0, 0], CARD), box(0.392, 0.05, 0.522, [0, 0.33, 0], "#c89c6a")],
  pallet: () => [block(0.8, 0.03, 1.2, [0, 0.11, 0], "#a98557"), ...[-0.35, 0, 0.35].map((x) => block(0.1, 0.11, 1.2, [x, 0, 0], "#8a6a42"))],
  barrel: () => [cyl(0.28, 0.28, 0.88, [0, 0.44, 0], "#2f5a8a", { seg: 12 }), cyl(0.285, 0.285, 0.04, [0, 0.2, 0], "#24496f", { seg: 12 }), cyl(0.285, 0.285, 0.04, [0, 0.68, 0], "#24496f", { seg: 12 })],
  suitcase: () => [block(0.69, 0.5, 0.24, [0, 0, 0], "#5a3a24"), box(0.2, 0.06, 0.04, [0, 0.53, 0], DARK)],
  toolbox: () => [block(0.4, 0.22, 0.27, [0, 0, 0], "#c0302a"), block(0.3, 0.06, 0.03, [0, 0.22, 0], DARK)],
  trash_can: () => [block(0.77, 0.8, 0.55, [0, 0, 0], "#3f5a40"), block(0.79, 0.08, 0.57, [0, 0.8, 0], "#33493a")],
  trash_bag: () => [ball(0.27, [0, 0.27, 0], "#151515", { s: [1, 1.05, 0.85] }), ball(0.08, [0, 0.55, 0], "#151515")],
  dumpster: () => [block(2.1, 1.25, 1.3, [0, 0.15, 0], "#2b5a36"), box(2.15, 0.08, 1.35, [0, 1.42, -0.05], "#244a2e", { r: [-0.08, 0, 0] }), ...wheel(0.9, 0.5, 0.08), ...wheel(-0.9, 0.5, 0.08)],
  tyre: () => [{ ...cyl(0.3, 0.3, 0.16, [0, 0.3, 0], "#151516", { r: [Math.PI / 2, 0, 0], seg: 12 }) }],
  bottles: () => [-0.25, -0.1, 0.05, 0.2].flatMap((x, i) => [cyl(0.035, 0.035, 0.22, [x, 0.11, 0], ["#2f6a3a", "#6a3a1a", "#3a5a8a", "#2f6a3a"][i]), cyl(0.012, 0.015, 0.1, [x, 0.27, 0], "#2f2f2f")]),
  cigarette_pack: () => [block(0.056, 0.1, 0.03, [0, 0, 0], "#d8d8d8"), block(0.057, 0.035, 0.031, [0, 0.065, 0], "#c0302a")],
  // ---- electronics ----
  laptop: () => [block(0.36, 0.02, 0.25, [0, 0, 0], "#3a3d42"), box(0.36, 0.24, 0.015, [0, 0.13, -0.12], "#3a3d42", { r: [-0.25, 0, 0] }), box(0.32, 0.2, 0.005, [0, 0.13, -0.11], "#7fd8ff", { r: [-0.25, 0, 0], kind: "glow" })],
  tv_crt: () => [block(0.4, 0.38, 0.35, [0, 0, 0], "#2b2b2e"), box(0.3, 0.24, 0.01, [0, 0.2, 0.176], "#8fb8ff", { kind: "glow" })],
  tv_wood: () => [block(0.6, 0.44, 0.47, [0, 0, 0], WOOD), box(0.4, 0.3, 0.01, [-0.05, 0.23, 0.236], "#8fb8ff", { kind: "glow" })],
  boombox: () => [block(0.72, 0.4, 0.18, [0, 0, 0], "#1c1c1e"), cyl(0.11, 0.11, 0.02, [-0.2, 0.2, 0.09], "#555", { r: [Math.PI / 2, 0, 0] }), cyl(0.11, 0.11, 0.02, [0.2, 0.2, 0.09], "#555", { r: [Math.PI / 2, 0, 0] }), box(0.5, 0.03, 0.03, [0, 0.45, 0], "#888")],
  amplifier: () => [block(0.6, 0.54, 0.3, [0, 0, 0], "#18181a"), box(0.5, 0.3, 0.01, [0, 0.22, 0.151], "#3a3a3a"), box(0.5, 0.05, 0.01, [0, 0.47, 0.151], "#d4b46a")],
  camera: () => [block(0.2, 0.08, 0.14, [0, 0, 0], DARK), cyl(0.035, 0.035, 0.1, [0, 0.04, 0.1], "#111", { r: [Math.PI / 2, 0, 0] })],
  security_camera: () => [box(0.12, 0.12, 0.35, [0, 0.2, 0.1], "#d8d8d8"), box(0.03, 0.2, 0.03, [0, 0.1, -0.1], "#aaa"), box(0.06, 0.06, 0.01, [0, 0.2, 0.28], "#ff2a2a", { kind: "glow" })],
  cash_register: () => [block(0.5, 0.2, 0.55, [0, 0, 0], "#2a2b2f"), box(0.4, 0.2, 0.1, [0, 0.35, -0.15], "#2a2b2f", { r: [-0.4, 0, 0] }), box(0.2, 0.08, 0.01, [0, 0.5, -0.1], "#6aff9a", { kind: "glow" })],
  wall_clock: () => [cyl(0.16, 0.16, 0.04, [0, 0.16, 0], "#f2efe6", { r: [Math.PI / 2, 0, 0], seg: 16 }), box(0.01, 0.1, 0.01, [0, 0.2, 0.025], "#111"), box(0.08, 0.01, 0.01, [0.03, 0.16, 0.025], "#111")],
  ukulele: () => [ball(0.09, [0, 0.12, 0], "#b8763a", { s: [1, 1.2, 0.3] }), block(0.04, 0.3, 0.02, [0, 0.22, 0], WOOD_D)],
  // ---- shop ----
  safe: () => [block(0.62, 0.95, 0.67, [0, 0, 0], "#3a4048"), cyl(0.08, 0.08, 0.03, [0.1, 0.55, 0.34], "#c9b06a", { r: [Math.PI / 2, 0, 0], seg: 12 }), box(0.02, 0.2, 0.03, [-0.2, 0.5, 0.345], "#c9b06a")],
  display_counter: () => [
    block(1.8, 0.55, 0.6, [0, 0, 0], "#3a2a22"),
    block(1.7, 0.34, 0.5, [0, 0.58, 0], "#bfe0ff", { kind: "glass", name: "glass" }),
    ...[-0.6, -0.2, 0.2, 0.6].map((x, i) => block(0.18, 0.06, 0.18, [x, 0.56, 0], ["#ffd34a", "#e0e6ff", "#ffd34a", "#ff6a8a"][i], { kind: "glow", name: "goods" })),
    box(1.8, 0.03, 0.6, [0, 0.93, 0], STEEL),
  ],
  security_grille: () => [...Array(12)].map((_, i) => block(0.03, 2.2, 0.03, [-0.95 + i * 0.173, 0, 0], "#55595f")).concat([box(2, 0.05, 0.05, [0, 1.1, 0], "#55595f"), box(2, 0.05, 0.05, [0, 2.15, 0], "#55595f")]),
  shop_door: () => [block(0.1, 2.16, 0.15, [-0.51, 0, 0], DARK), block(0.1, 2.16, 0.15, [0.51, 0, 0], DARK), box(1.12, 0.1, 0.15, [0, 2.11, 0], DARK), block(0.92, 2.06, 0.05, [0, 0, 0], "#9fc6ff", { kind: "glass", name: "leaf" })],
  open_sign: () => [box(0.62, 0.32, 0.02, [0, 0.16, 0], "#ff3a6a", { kind: "glow" })],
  // ---- lights ----
  hanging_lamp: () => [cyl(0.005, 0.005, 1.0, [0, 0.86, 0], "#111"), cyl(0.08, 0.27, 0.26, [0, 0.23, 0], "#2a2d30", { seg: 14 }), cyl(0.2, 0.2, 0.02, [0, 0.1, 0], LAMP, { kind: "glow", seg: 14 })],
  wall_lamp: () => [box(0.06, 0.3, 0.06, [0, 1.4, 0], "#222"), box(0.04, 0.04, 0.4, [0, 1.5, 0.2], "#222"), ball(0.1, [0, 1.42, 0.42], LAMP, { kind: "glow" })],
  ceiling_tube_light: () => [box(0.91, 0.03, 0.05, [0, 0.015, 0], "#eaf4ff", { kind: "glow" })],
  caged_ceiling_light: () => [cyl(0.12, 0.12, 0.2, [0, 0.55, 0], "#2a2a2a"), ball(0.1, [0, 0.4, 0], LAMP, { kind: "glow" })],
  street_lamp: () => [cyl(0.06, 0.09, 3.8, [0, 1.9, 0], DARK), box(0.6, 0.1, 0.25, [0.25, 3.8, 0], DARK), box(0.4, 0.04, 0.18, [0.3, 3.74, 0], LAMP, { kind: "glow" })],
  street_light_modern: () => [cyl(0.08, 0.12, 7, [0, 3.5, 0], "#3a3d42"), box(0.12, 0.1, 2.2, [0, 6.95, 1.1], "#3a3d42"), box(0.25, 0.05, 0.7, [0, 6.88, 1.9], "#e8f0ff", { kind: "glow" })],
  // ---- street ----
  fire_hydrant: () => [cyl(0.11, 0.13, 0.6, [0, 0.3, 0], "#c8302a"), ball(0.11, [0, 0.62, 0], "#c8302a"), cyl(0.05, 0.05, 0.3, [0, 0.42, 0], "#c8302a", { r: [0, 0, Math.PI / 2] })],
  traffic_cone: () => [cyl(0.02, 0.15, 0.7, [0, 0.38, 0], "#ff6a1a"), cyl(0.09, 0.11, 0.1, [0, 0.38, 0], "#f2f2f2"), block(0.34, 0.03, 0.34, [0, 0, 0], "#ff6a1a")],
  concrete_barrier: () => [block(1.54, 0.25, 0.62, [0, 0, 0], "#a8a49a"), block(1.54, 0.58, 0.22, [0, 0.25, 0], "#a8a49a"), box(1.55, 0.12, 0.23, [0, 0.6, 0], "#d8402a")],
  utility_box: () => [block(0.52, 1.1, 0.43, [0, 0, 0], "#5a6a5a"), box(0.4, 0.01, 0.01, [0, 0.6, 0.22], "#333")],
  payphone: () => [block(0.4, 0.74, 0.3, [0, 0, 0], "#2a5ab8"), box(0.3, 0.2, 0.01, [0, 0.5, 0.151], "#bfe0ff", { kind: "glow" }), box(0.06, 0.2, 0.06, [-0.15, 0.4, 0.17], "#111")],
  manhole_cover: () => [cyl(0.34, 0.34, 0.03, [0, 0.015, 0], "#2e3034", { seg: 14 })],
  aircon_unit: () => [block(0.8, 0.9, 0.37, [0, 0, 0], "#c8ccd0"), cyl(0.3, 0.3, 0.02, [0, 0.45, 0.19], "#55595f", { r: [Math.PI / 2, 0, 0], seg: 14 })],
  chainlink_fence_panel: () => [block(1.9, 2.3, 0.02, [0, 0, 0], "#8a9098", { kind: "glass" }), box(1.9, 0.04, 0.04, [0, 2.3, 0], "#8a9098"), box(1.9, 0.04, 0.04, [0, 0.05, 0], "#8a9098")],
  chainlink_fence_post: () => [cyl(0.05, 0.05, 2.5, [0, 1.25, 0], "#8a9098")],
  traffic_light_head: () => [block(0.33, 1, 0.3, [0, 0, 0], "#1a1a1a"), ball(0.09, [0, 0.8, 0.15], "#ff2a2a", { kind: "glow" }), ball(0.09, [0, 0.5, 0.15], "#3a2a10"), ball(0.09, [0, 0.2, 0.15], "#103a1a")],
  pistol: () => [box(0.03, 0.1, 0.035, [0, 0.05, 0], "#1b1c20", { r: [0, 0, 0.2] }), box(0.2, 0.035, 0.03, [0.07, 0.11, 0], "#1b1c20")],
  // ---- vehicles ----
  van: () => car(5.2, 2.1, 2.3, { from: -2.4, to: 1.6, h: 1.3 }, { boxy: true }),
  van_ambulance: () => car(6.2, 2.4, 2.4, { from: -3, to: 2.2, h: 1.4 }, { boxy: true }),
  saloon: () => car(4.7, 1.85, 1.45, { from: -1.3, to: 0.9, h: 0.55 }),
  hatchback: () => car(4, 1.8, 1.5, { from: -1.6, to: 0.7, h: 0.6 }),
  pickup: () => car(5.4, 2, 1.8, { from: -0.2, to: 1.4, h: 0.75 }),
  covered_car: () => [block(1.8, 1.1, 4.3, [0, 0.25, 0], "#5a6068", { name: "paint" }), block(1.6, 0.4, 2.2, [0, 1.0, -0.2], "#5a6068", { name: "paint" }), ...wheel(0.82, 1.4), ...wheel(-0.82, 1.4), ...wheel(0.82, -1.4), ...wheel(-0.82, -1.4)],
  // ---- buildings ----
  shutter_door: () => [block(1.08, 2.4, 0.1, [0, 0, 0], "#6a6e74"), ...[...Array(10)].map((_, i) => box(1.08, 0.02, 0.11, [0, 0.2 + i * 0.22, 0], "#55595f"))],
  shutter_window: () => [block(2.1, 1.85, 0.1, [0, 0, 0], "#6a6e74"), ...[...Array(8)].map((_, i) => box(2.1, 0.02, 0.11, [0, 0.2 + i * 0.22, 0], "#55595f"))],
  sign_board: () => [plane(1, 1, [0, 0.5, 0], "#fff")],
};
PROPS.shutter_door_graffiti = PROPS.shutter_door;
PROPS.shutter_window_graffiti = PROPS.shutter_window;
