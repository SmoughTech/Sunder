# Seeing the real game from a headless machine

`shot.js` boots a real server on the reference world (seed 5), opens the real client in headless Chrome
(SwiftShader WebGL2) and saves screenshots. It needs the real three.js r128, which is git-ignored:

    npm install three@0.128.0          # once, in the repo root (the game page loads ../node_modules/three/build/three.min.js)
    bash client/build.sh
    NODE_PATH=<dir with ws and playwright> node tools/test/shot.js /tmp/out

Environment variables:

- `HOOK`  page-side JavaScript, steps separated by `@@`; a screenshot `<out>_<n>.png` is saved after each step.
  Helpers on the page: `__cam(dx, dy, dz, lookY)` fixes the camera relative to the player (`__cam()` restores it),
  `__dress()` puts clothes and a sword on the player, `__time(hour)` sets the clock for a few seconds.
- `TP=x,z`  teleport the test player (server side) before the hooks run.
- `SRV`  server-side JavaScript body with `srv`, `me` (the test player) and `SH` (shared) in scope, e.g. spawn boats or NPCs through `srv._debug`.
- `WAIT`  milliseconds between hook and screenshot (default 2000). `PAGE` another built page in `game/`. `TRACE=text` prints stacks of console warnings containing the text.

Page errors and console errors are printed. `THREE.Material: 'color' parameter is undefined` comes from `Beast.M` and is old.
The software renderer is slow (a few frames a second) and its frame rate says nothing about a real graphics card; compare
`renderer.info.render.triangles` instead. The inventory figure (second WebGL canvas) does not show up in these screenshots.
