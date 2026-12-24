# For builders
- Real game with bots: `?auto=bots&still=1&q=2` (n=3 for two kites). `&auto=1` puts you on seat 0. `still=1` stops the loop: drive it with `step(n)` from tools/shot.mjs.
- `window.__dbg`: `app`, `engine`, `frame`, `session`, `step(n, dt)` (returns mean JS ms per frame without drawing), `stats()`, `go(c)` jumps to checkpoint c (then step a few frames), `body(i, {...})` sets fields of a body, `keys(bits)` holds buttons.
- Wait for `window.__dbg?.app.ready` before anything else. Page errors are printed by the tool.
- The build that must work: `npx tsc --noEmit` and `npx vite build` (the lead runs it).
