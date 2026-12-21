# 世界模型 (world model) in 天阙: what it means here

The owner asked (2026-12) for deep fixes to 穿模 (walking through things) and 卡顿 (stutter), using "world model" ideas.
Here a world model is the engineering idea, not a neural network: one description of the world that every part of the
game reads (drawing, physics, the camera, spawning, the network), and work done in detail only where someone can see.

## One truth
- Rocks: `src/game/rocks.ts` `worldRocks()` places all ~6400 (it used to be inside the terrain renderer, so physics
  never knew about them). Terrain.tsx draws exactly that list. Physics: `pushOutOfRocks` (a body goes round a rock too
  tall to step onto), `rockTop` in sim `floorAt` (small rocks are stood on, as a dome), `inRock` for the camera boom,
  events' `okSpot` and sagas' spawn spots. Approximation: a circle at the foot and a dome top; the drawn rock is lumpy.
- 雪岭: boulders `snowBoulders()` and the canyon's ice `canyonCrystals()` are shared lists too (round posts in BUILDINGS).
- The summit's 天梯: stairs whose tops are lifted clear of the ground (`climbTops`); the slope rule doesn't stop a body
  standing on built steps (the ground grid had packed the last bend's rise past MAX_SLOPE).

## Detail where it's seen
- `Sim.markDormant`: benched bodies do nothing; bodies more than 150 m from every watcher (you, guests), at rest and
  minding their own business, aren't moved. Bodies push each other through a 1 m grid (was every pair of 545).
  Measured in node (scratch wm/simprof.mts): 3.2 to 3.7 ms a frame before, 0.9 to 1.75 ms after.
- Rig: a benched body loads its model only when first called up; clips are built once per body file and shared.
- `render/texcap.ts`: textures are scaled down at load by quality level (all models' textures decoded were ~5 GB).

## Predict
- Shaders compiled ahead in the background (`Warmup` in Scene: compileAsync at 3 / 15 / 45 s), and production builds
  don't wait on the driver's compile status (`checkShaderErrors = false`).

## Seeing it on players' machines
- F9 → 发送诊断 (and once by itself after a bad minute): `src/net/diag.ts` posts GPU, frame history, draw counts,
  memory and the browser to the hub (`/api/diag/put`); read back with `gh workflow run diag.yml [-f code=...]` and
  `gh run view --log` (the container can't reach workers.dev; GitHub's runners can).

## Known limits
- No GPU in the build container: real frame rates and looks are only seen on players' machines.
- Rock shapes are approximate; tree foliage and Tripo props' odd shapes still let things through; weapons and limbs
  pass through bodies (would need IK).
- Far travellers pause until they snap (50 s) when seen again.
- Next: KTX2 compressed textures, impostors for far houses and trees, fewer shadow casters, loading ahead along the
  road you're on, and a mirror nearer China than GitHub Pages.
