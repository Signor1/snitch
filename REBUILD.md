# SNITCH rebuild — task list

Branch: `feat/lowpoly-rebuild`. Goal: easy to understand, smooth on any phone, nothing reused across chapters.
Contracts do not change: renames are only what the player reads.

## Budgets (checked in Chrome on every scene)
- Under 60 draw calls and 120k triangles per frame; 60 fps desktop, 30+ fps on a mid-range phone.
- Under 2 MB of models per district; the first screen loads under 1.5 MB of 3D.
- Body text at least 16 px (18 px in the story crawl); tap targets at least 44 px.

Where we are (desktop Chrome; phone = 390×844, CPU slowed 4×):

| | Before | After |
|---|---|---|
| 3D files shipped | ~18 MB (`public/real`, `public/models`) | 650 KB of models (`public/m`), whole `public/` 956 KB |
| Title screen | 241 draw calls, 283k triangles | ~70 draw calls, ~40k triangles |
| Lights | 20+ point/spot lights, shadows, HDR sky | 5 fixed lights, no shadow maps, no HDR |
| Phone frame rate (throttled) | — | 72–118 renders/s in every set |
| Phone ready to tap (prod build, Fast 4G, throttled) | — | 4.4 s, 1.8 MB transferred |

Draw calls per set, all chapters: hideout 58–106, street 82–137, inside 34–46. Streets and the endless-mode
hideout are still over the 60 target; they render at full speed on the throttled phone, so this is headroom
work, not a blocker.

## Track A — assets and world (`app/public`, `app/src/world`; the asset build script is kept locally)
- [x] A1. Asset pipeline (local build script, not in the repo): Quaternius CC0 bodies simplified to ~4.5k triangles, no textures, a region attribute so one toon shader paints the outfit; hair on one shared rig; two trimmed animation files.
- [x] A2. Low-poly kit (`kit.ts`, `props.ts`, `Prop.tsx`): every prop, vehicle and surface built in code with baked vertex colours.
- [x] A3. Lighting: one fixed five-light rig themed per chapter (`World.tsx`); set lights are `Practical` placeholders; bloom only on desktop and lazy-loaded.
- [x] A4. Sets: hidden sets cost nothing; still props merged per set by `Batch.tsx`.
- [x] A5. One theme per chapter (`themes.ts`): district palette, weather, landmark on the skyline (`Landmark.tsx`), its own hideout corner (`Corners.tsx`) and its own wall dressing in every venue (`Decor.tsx`). Daily and endless modes have their own too.
- [x] A6. Deleted `public/real`, `public/models` and the scanned-model code; credits updated.
- [ ] A7. Bring the busiest streets under 60 draw calls (instance the cars, fold the shopfront signs into one texture).

## Track B — story, wording and onboarding (`app/src/hud`, `shell`, `story`, `routes`)
- [x] B1. Story crawl dialog (`components/Crawl.tsx`): text rises from the bottom, 18–20 px, hold to speed up, Skip.
- [x] B2. Every briefing says what is private at that step, accurate for practice, on-chain and rooms.
- [x] B3. Plain game words everywhere (`game/words.ts`).
- [x] B4. Guided prologue: one idea per job, a pointer on the real button.
- [x] B5. Sizes and contrast: 16 px minimum, 44 px buttons.

## Track C — verify
- [x] C1. 44 unit tests and `tsc -b` pass; lint has warnings only.
- [x] C2. Prologue, chapter 1 and chapter 8 (every raid type) played end to end by an in-page autopilot: no errors. The story crawl was checked scrolling live.
- [x] C3. Draw calls and frame rate measured on every set, desktop and throttled phone.
