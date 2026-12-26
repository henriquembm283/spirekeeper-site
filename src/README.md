# 3D tower viewer source

`forge3d.js` is the source of `assets/forge/forge3d.min.js` (the 3D view in the Towers section).
The page loads only the bundled file, and only when the Towers section comes near the screen.

Rebuild after changing it (needs Node; three.js and esbuild are fetched by npx):

    npm install --no-save three@0.188.0 esbuild && npx esbuild src/forge3d.js --bundle --minify --format=esm --outfile=assets/forge/forge3d.min.js

The tower models in `assets/forge/models/` are the game's `art/3d/towers/*.glb`, shrunk with
`npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024`.
