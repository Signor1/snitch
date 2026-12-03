import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLOW, SOLID } from "./kit";

/**
 * Static batching. Everything inside that doesn't move is merged, one mesh per material, once it has
 * mounted: a street of a hundred boxes becomes a dozen draw calls. Pass a `version` that changes whenever
 * the contents do (a new street, a new venue) and it rebuilds.
 *
 * Left alone: skinned, instanced and textured meshes, points and lines, anything already hidden, and any
 * object (or child of one) with `userData.dynamic` set.
 */
export function Batch({ version, children }: { version: string | number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const made: THREE.Mesh[] = [];
    const hidden: THREE.Object3D[] = [];
    // wait one frame so every child has mounted and placed itself
    const raf = requestAnimationFrame(() => {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
      const visit = (o: THREE.Object3D) => {
        if (o.userData.dynamic || !o.visible) return;
        const m = o as THREE.Mesh;
        const mat = m.material as THREE.Material & { map?: THREE.Texture | null; vertexColors?: boolean };
        const ok = m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && !mat.map && m.geometry.attributes.position;
        if (ok) {
          let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          // a plain one-colour material folds into the shared vertex-colour one: one draw call for all of them
          const into = plainInto(mat);
          for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && !(name === "color" && mat.vertexColors && !into)) g.deleteAttribute(name);
          if (into) paint(g, (mat as THREE.MeshToonMaterial).color);
          if (!g.attributes.normal) g.computeVertexNormals();
          g = g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
          if (m.matrixWorld.determinant() < 0) flip(g);
          const target = into ?? mat;
          let list = groups.get(target);
          if (!list) groups.set(target, (list = []));
          list.push(g);
          m.visible = false;
          hidden.push(m);
        }
        for (const c of o.children) visit(c);
      };
      for (const c of root.children) visit(c);
      for (const [mat, list] of groups) {
        const merged = mergeGeometries(list);
        list.forEach((g) => g.dispose());
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, mat);
        mesh.matrixAutoUpdate = false;
        mesh.userData.batched = true;
        root.add(mesh);
        made.push(mesh);
      }
    });
    return () => {
      cancelAnimationFrame(raf);
      for (const m of made) {
        root.remove(m);
        m.geometry.dispose();
      }
      for (const o of hidden) o.visible = true;
    };
  }, [version]);
  return <group ref={ref}>{children}</group>;
}

/** The shared material a plain, opaque, single-colour material can be folded into, if any. */
function plainInto(mat: THREE.Material): THREE.Material | undefined {
  const m = mat as THREE.MeshToonMaterial & THREE.MeshBasicMaterial;
  if (mat === SOLID || mat === GLOW || m.vertexColors || m.transparent || m.map || !m.fog || mat.side !== THREE.FrontSide) return undefined;
  if (mat.type === "MeshToonMaterial" && m.emissive.getHex() === 0) return SOLID;
  if (mat.type === "MeshBasicMaterial" && !m.toneMapped) return GLOW;
  return undefined;
}

function paint(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
}

/** A mirrored transform turns triangles inside out; turn them back by swapping two corners of each. */
function flip(g: THREE.BufferGeometry) {
  for (const attr of Object.values(g.attributes) as THREE.BufferAttribute[]) {
    const a = attr.array as Float32Array;
    const n = attr.itemSize;
    for (let i = 0; i < a.length; i += 3 * n)
      for (let k = 0; k < n; k++) {
        const t = a[i + n + k];
        a[i + n + k] = a[i + 2 * n + k];
        a[i + 2 * n + k] = t;
      }
  }
}
