# SNITCH - third-party asset credits

Everything that ships in `app/public/m/` comes from the packs below. All are CC0 1.0 (public domain
dedication); credit is given as a courtesy. They were simplified, stripped of textures and compressed for the web.

## Quaternius - CC0-1.0

| Shipped file | From | Link |
|---|---|---|
| `m/body_m.glb`, `m/body_f.glb` | Universal Base Characters (Standard): Superhero male and female bodies, eyes and brows. Simplified to about 4,500 triangles, textures removed (outfits are painted in code) | https://quaternius.itch.io/universal-base-characters |
| `m/hair.glb` | Universal Base Characters (Standard): hairstyles rigged to the head bone (beard, buns, buzzed, buzzed female, long, simple parted) | https://quaternius.itch.io/universal-base-characters |
| `m/anims1.glb` | Universal Animation Library (Standard): 20 clips (idles, talking, walking, jogging, sprinting, sitting, driving, crouching, pistol, interact, pick up, fall) | https://quaternius.itch.io/universal-animation-library |
| `m/anims2.glb` | Universal Animation Library 2 (Standard): 7 clips (fold arms, no, phone call, yes, drink, open chest, carry) | https://quaternius.itch.io/universal-animation-library-2 |

## Made for SNITCH

Every building, prop, vehicle, landmark and room is built in code from simple shapes (`app/src/world/props.ts`,
`Landmark.tsx`, `Corners.tsx`, `Decor.tsx`). The title-screen pictures in `art/` are captures of the game.
Music and sound effects are generated in the browser (`app/src/fx/audio.ts`).
