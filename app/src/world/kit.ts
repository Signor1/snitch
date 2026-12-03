import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The low-poly kit. Everything in the world is built from a few primitives with colours baked into the
// vertices, so a whole prop is one mesh and every prop shares one material. No textures, no maps.

/** Three-step ramp: lit, mid, shade. Gives the flat, cartoon light. */
const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
})();

const toons = new Map<string, THREE.MeshToonMaterial>();
/** Shared toon material for one flat colour. Callers that change it must clone it. */
export function toon(color: string) {
  let m = toons.get(color);
  if (!m) toons.set(color, (m = new THREE.MeshToonMaterial({ color, gradientMap: ramp })));
  return m;
}

/** Solid parts: colour lives in the vertices. */
export const SOLID = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
/** Lamps, screens, neon: unlit, and bright enough to bloom on desktop. */
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
/** Windows and display glass. */
export const GLASS = new THREE.MeshBasicMaterial({ color: "#9fc6ff", transparent: true, opacity: 0.18, depthWrite: false });

export type Kind = "solid" | "glow" | "glass";
export interface Part {
  g: THREE.BufferGeometry;
  c: string;
  kind?: Kind;
  /** Lets a caller hide or repaint a part (e.g. "paint", "goods"). */
  name?: string;
}

type V3 = [number, number, number];
const place = (g: THREE.BufferGeometry, p: V3, r?: V3) => {
  if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)));
  return g.translate(...p);
};

/** Box by size, centred on p. */
export const box = (w: number, h: number, d: number, p: V3, c: string, o: { r?: V3; kind?: Kind; name?: string } = {}): Part => ({ g: place(new THREE.BoxGeometry(w, h, d), p, o.r), c, kind: o.kind, name: o.name });
/** Box standing on y = p[1]. */
export const block = (w: number, h: number, d: number, p: V3, c: string, o: { r?: V3; kind?: Kind; name?: string } = {}): Part => box(w, h, d, [p[0], p[1] + h / 2, p[2]], c, o);
export const cyl = (rt: number, rb: number, h: number, p: V3, c: string, o: { r?: V3; kind?: Kind; name?: string; seg?: number } = {}): Part => ({ g: place(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 10), p, o.r), c, kind: o.kind, name: o.name });
export const ball = (r: number, p: V3, c: string, o: { kind?: Kind; name?: string; s?: V3 } = {}): Part => {
  const g = new THREE.SphereGeometry(r, 10, 7);
  if (o.s) g.scale(...o.s);
  return { g: g.translate(...p), c, kind: o.kind, name: o.name };
};
export const plane = (w: number, h: number, p: V3, c: string, o: { r?: V3; kind?: Kind; name?: string } = {}): Part => ({ g: place(new THREE.PlaneGeometry(w, h), p, o.r), c, kind: o.kind, name: o.name });

const tmp = new THREE.Color();
/** Bakes each part's colour into its vertices and merges parts of the same kind into one geometry. */
export function bake(parts: Part[], o: { tint?: string; paint?: string; glow?: number; hide?: string[] } = {}) {
  const out: Partial<Record<Kind, THREE.BufferGeometry>> = {};
  const tint = o.tint ? new THREE.Color(o.tint) : null;
  for (const kind of ["solid", "glow", "glass"] as Kind[]) {
    const mine = parts.filter((p) => (p.kind ?? "solid") === kind && !(p.name && o.hide?.includes(p.name)));
    if (!mine.length) continue;
    const gs = mine.map((p) => {
      const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone()).deleteAttribute("uv");
      tmp.set(p.name === "paint" && o.paint ? o.paint : p.c);
      if (kind === "solid" && tint && p.name !== "lamp") tmp.multiply(tint);
      if (kind === "glow") tmp.multiplyScalar(o.glow ?? 1.6);
      const n = g.getAttribute("position").count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([tmp.r, tmp.g, tmp.b], i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      return g;
    });
    out[kind] = mergeGeometries(gs)!;
    gs.forEach((g) => g.dispose());
  }
  return out;
}

export const MATERIAL: Record<Kind, THREE.Material> = { solid: SOLID, glow: GLOW, glass: GLASS };

/** A seeded random in [0, 1). */
export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
