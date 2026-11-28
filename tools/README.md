# 重建雕像的圖 · Rebuilding the statue pictures

The pictures in `hooks/scene-*.js` are computed; nothing here is drawn by hand.

1. Download each statue's scan from SMK (the `scan` link in `statues.json`, Public Domain Mark) into `data/<name>.stl`.
2. Compute its maps with Blender (tested with Blender 5.2), using the `maps` numbers in `statues.json` (height in pixels, view yaw in degrees, ambient-occlusion rays):

   ```
   blender -b --factory-startup --python tools/maps.py -- data/venus.stl data/venus 3800 350 12
   ```

   This writes `mask.bin`, `depth.bin`, `normal.bin`, `ao.bin`, `meta.json` and a shaded `preview.png` into `data/venus` (a few hundred MB per statue at 3800 px; a few minutes each).
3. Build and pack every statue: `node tools/build.js` (or `DATA_DIR=<folder> node tools/build.js`). It writes `out/<name>-{open,still,dissolve}.svg` and packs them into `hooks/scene-<name>.js`.

- `plate.js` draws one statue from its maps (settings from environment variables, listed per statue in `statues.json`); `animate.js` adds the rise, the dissolve and the gold title; `engrave.js` holds the shared helpers (contours, simplification, hatching); `pack.js` writes the hook modules.
- Each SVG must stay under 131,072 characters (an `Svg` source's limit) and each module file under 1 MB; `pack.js` checks both.
- `glyphs.py` extracts the title letters from IM FELL English Italic (Google Fonts, OFL 1.1) into `glyphs.json`: `python glyphs.py <font>.ttf glyphs.json "Venus de Milo Moses Athena Caryatid"` (needs fontTools).
