import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { bake, MATERIAL, type Kind } from "./kit";
import { PROPS } from "./props";

const cache = new Map<string, Partial<Record<Kind, THREE.BufferGeometry>> & { box: THREE.Box3 }>();

function build(name: string, o: { tint?: string; paint?: string; glow?: number; hide?: string[] }) {
  const key = `${name}|${o.tint ?? ""}|${o.paint ?? ""}|${o.glow ?? ""}|${o.hide?.join() ?? ""}`;
  let hit = cache.get(key);
  if (!hit) {
    const make = PROPS[name];
    if (!make) throw new Error(`no low-poly prop called ${name}`);
    const parts = make();
    // fit by the whole prop, so hiding a part never resizes the rest
    const box = new THREE.Box3();
    for (const p of parts) {
      p.g.computeBoundingBox();
      box.union(p.g.boundingBox!);
    }
    hit = { ...bake(parts, o), box };
    cache.set(key, hit);
  }
  return hit;
}

/**
 * A low-poly prop fitted to a size and stood on the floor. `url` names the prop (the old model paths still
 * work); pass one target size in metres (height, width, depth or longest). One draw call per kind of part.
 */
export function Prop({
  url,
  height,
  width,
  depth,
  longest,
  emissive,
  tint,
  paint,
  hide,
  ...props
}: {
  url: string;
  height?: number;
  width?: number;
  depth?: number;
  longest?: number;
  /** Brightness of lamps and screens. */
  emissive?: number;
  /** Multiplied over the prop's own colours. */
  tint?: string;
  /** Body colour for a vehicle. */
  paint?: string;
  /** Parts to leave out, e.g. a counter's goods once stolen. */
  hide?: string[];
} & Omit<React.ComponentProps<"group">, "children">) {
  const name = url.split("/").pop()!.replace(/\.glb$/, "");
  const hideKey = hide?.map((h) => h.replace(/^.*_(goods|glass|leaf)$/, "$1")).join();
  const geo = useMemo(() => build(name, { tint, paint, glow: emissive === undefined ? undefined : 0.8 + emissive * 0.4, hide: hideKey?.split(",") }), [name, tint, paint, emissive, hideKey]);
  const { scale, offset } = useMemo(() => {
    const size = geo.box.getSize(new THREE.Vector3());
    const scale = height ? height / size.y : width ? width / size.x : depth ? depth / size.z : longest ? longest / Math.max(size.x, size.y, size.z) : 1;
    const c = geo.box.getCenter(new THREE.Vector3());
    return { scale, offset: [-c.x, -geo.box.min.y, -c.z] as [number, number, number] };
  }, [geo, height, width, depth, longest]);
  return (
    <group {...props}>
      <group scale={scale}>
        {(["solid", "glow", "glass"] as Kind[]).map((k) => geo[k] && <mesh key={k} geometry={geo[k]} material={MATERIAL[k]} position={offset} />)}
      </group>
    </group>
  );
}

/** Frees every baked prop: call when leaving the game for good. */
export function useDisposeProps() {
  useEffect(
    () => () => {
      for (const g of cache.values()) (["solid", "glow", "glass"] as Kind[]).forEach((k) => g[k]?.dispose());
      cache.clear();
    },
    [],
  );
}
