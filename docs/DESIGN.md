# Patang Pals: design and ownership contract

One friend runs across the roofs of an old walled city holding the string. The other friend(s) ARE the kites. Speed keeps the kite up, the kite carries the runner over gaps. Roles rotate at every checkpoint.
PC browsers, 1 to 3 people, online by link. Side view: everything playable is at z = 0, the camera looks along -z. Smoothness beats visuals, always. Original names, characters and art only.

## Look
The hour before sunset on the day of the kite festival. It must look like a premium game somebody would pay for, not a demo: rich, warm, clear, a place you want to be in.
- Low sun BEHIND the city and a little to the right (`SUN` in client/view/engine.ts): golden rims on everybody, paper kites glow from behind, long shadows come towards the camera, dusty light between layers of houses.
- Sky: apricot at the horizon, through pale rose, to a clear soft blue-teal above, thin lit clouds. Hundreds of small kites far away.
- City: plaster in indigo, rose, ochre, lime white, terracotta, with turquoise doors; carved balconies, jharokha windows, domed chhatris, water tanks, potted marigolds, strings of festival flags, dish antennas, stairs, drying clothes, a fort on the hill. Real proportions (a storey is 3 m, a person 1.62 m), rich detail, soft wear, never grey boxes, never toy blocks.
- The PLAY LANE must read at a glance: things you stand on have a crisp lit top edge and are more saturated; the background is lighter, hazier and lower in contrast. Hazards read as hazards (wires dark with sparks, crows black).
- Characters: stylised but well proportioned, expressive, great silhouettes, smooth procedural animation. Not capsules, not minecraft.
- No noise textures that shimmer, no z-fighting, no popping. Colours are chosen in sRGB and must survive the ACES-like grade in engine.ts.

## Budgets (high quality, 1080p, a mid-range laptop GPU at 60 fps)
All together: up to 350 draw calls, 900k triangles, 3 ms JS a frame, no per-frame allocation in update loops, no shader compiles after loading (`warm()`), 1 shadow map. `quality` 0..3 (low, medium, high, ultra): scale counts and drop extras at 0 and 1. World: 180 calls / 650k tris. Actors: 40 / 120k. Fx: 25 / 40k.
Instancing and merged geometry are the norm. Everything is procedural or made by us: no downloads, no external assets, except npm packages and fonts from npm (@fontsource*).

## Files and owners
| who | files |
|---|---|
| lead | shared/, server/, client/main.ts, client/app.ts, client/input.ts, client/net.ts, client/session.ts, client/view/engine.ts, client/view/frame.ts, client/view/camera.ts, index.html, configs |
| WORLD | client/view/world.ts, client/view/world/*, client/dev/world.* |
| ACTORS | client/view/actors.ts, client/view/actors/*, client/dev/actors.* |
| UI | client/ui/*, client/dev/ui.*, client/public/ui/* |
| SOUND + FX | client/audio/*, client/view/fx.ts, client/view/fx/*, client/dev/fx.* |

Only touch your own files. Need something from another area? Work around it and say so in your final report. Interfaces: `client/view/frame.ts` (what every view module gets each frame) and `client/contracts.ts`. Gameplay truth: `shared/types.ts`, `shared/level.ts`, `shared/sim.ts`: read them, do not change them.

## Working rules
- Work directly in /home/claude/patang-pals (one shared tree). Do NOT run git commands that change anything (no add, commit, checkout, stash, push): the lead commits.
- `npx tsc --noEmit` must stay clean for your files. Never leave the tree broken for others: write complete files.
- 2 cores and no GPU here. Software WebGL is slow and fps means nothing: count draw calls, triangles and JS milliseconds instead (`window.__dbg.stats()`).
- Pictures: `node tools/shot.mjs --port <yours> --out /tmp/<you> [--w 1280 --h 720] [--query "..."] script.mjs` (queued machine-wide, one browser at a time; keep runs under 3 minutes). See the top of the file. Your ports: WORLD 5401, ACTORS 5402, UI 5403, SOUND+FX 5404.
- LOOK at your pictures with the Read tool and be your own harshest critic. Compare with the best stylised games you know. Iterate until it is really good, at least four rounds.
- Stop only processes you started, by pid.
- Comments: short, only where the reason is not obvious. A `//` comment inside a long line swallows the rest of it: put comments on their own line or at the end.
- Final report to the lead: what is there, what is not, measured calls / tris / ms, known problems. Under 25 lines.
