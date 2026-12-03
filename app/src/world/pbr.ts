import { useMemo } from "react";
import * as THREE from "three";
import { toon } from "./kit";

// Surfaces used to be scanned texture sets. The low-poly world paints them flat: one toon colour each.

export type Surface = "asphalt_road" | "pavement_concrete" | "brick_red" | "brick_dark" | "concrete_wall" | "plaster_worn" | "facade_tiles_dark" | "metal_shutter" | "corrugated_iron" | "floor_tiles_checker" | "wood_floor_worn";

const BASE: Record<Surface, string> = {
  asphalt_road: "#2a2b31",
  pavement_concrete: "#5e5f66",
  brick_red: "#8a3f30",
  brick_dark: "#4a3a36",
  concrete_wall: "#7a7872",
  plaster_worn: "#a89a86",
  facade_tiles_dark: "#3a3e48",
  metal_shutter: "#6a6e74",
  corrugated_iron: "#5a6470",
  floor_tiles_checker: "#8a8a86",
  wood_floor_worn: "#6a4a30",
};

/** Flat material for a surface. `color` tints it, as the scanned version did. Size arguments are ignored. */
export function useSurface(name: Surface, _size?: [number, number], _metres?: number, opts: { color?: string; painted?: boolean; roughness?: number; envMapIntensity?: number; relief?: number } = {}) {
  return useMemo(() => {
    const c = new THREE.Color(BASE[name]);
    if (opts.color) c.multiply(new THREE.Color(opts.color)).multiplyScalar(1.5);
    return toon(`#${c.getHexString()}`);
  }, [name, opts.color]);
}
