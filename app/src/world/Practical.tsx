// Sets used to place their own point and spot lights. Each one made every pixel in view pay for it, and
// adding or removing one recompiled every shader. Lamps now glow through their own geometry and the
// world keeps one fixed rig (World.tsx), so this stands where a set's light used to be and draws nothing.
// It keeps the set code readable: you can still see where the light comes from.
export function Practical(_: Record<string, unknown>) {
  return null;
}
