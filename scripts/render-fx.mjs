#!/usr/bin/env node
// Render the pixel-art VFX listed in fx/manifest.json with pixelfx (https://github.com/patch-gg/pixelfx) and
// copy each sprite sheet (PNG + Aseprite-style JSON) to apps/web/public/fx/<name>.png|.json.
//
//   PIXELFX_DIR=../pixelfx node scripts/render-fx.mjs [name ...]
//
// This does what `node tools/render.mjs <id> --sheet` does (same renderFrames + spriteSheet from pixelfx's
// tools/lib/fxlib.mjs), plus two things for UI use: a per-entry `fps` override, and trimming every frame to the
// union bounding box of non-transparent pixels (pivot adjusted to match). Effects authored for Nyambung live
// in fx/effects/<category>/*.js and are copied into the pixelfx checkout before rendering.
import { readFileSync, readdirSync, mkdirSync, copyFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PIXELFX = resolve(ROOT, process.env.PIXELFX_DIR ?? "../pixelfx");
const OUT = join(ROOT, "apps/web/public/fx");
const PAD = 1;

if (!existsSync(join(PIXELFX, "tools/lib/fxlib.mjs"))) {
  console.error(`pixelfx not found at ${PIXELFX}. git clone https://github.com/patch-gg/pixelfx there or set PIXELFX_DIR.`);
  process.exit(1);
}

// our own effects -> <pixelfx>/src/fx/<category>/
const EFFECTS = join(ROOT, "fx/effects");
if (existsSync(EFFECTS))
  for (const cat of readdirSync(EFFECTS)) {
    const d = join(EFFECTS, cat);
    if (!statSync(d).isDirectory()) continue;
    mkdirSync(join(PIXELFX, "src/fx", cat), { recursive: true });
    for (const f of readdirSync(d)) if (f.endsWith(".js")) copyFileSync(join(d, f), join(PIXELFX, "src/fx", cat, f));
  }

const { loadEffect, renderFrames, spriteSheet } = await import(pathToFileURL(join(PIXELFX, "tools/lib/fxlib.mjs")).href);
const commit = execSync("git rev-parse HEAD", { cwd: PIXELFX }).toString().trim();
const manifest = JSON.parse(readFileSync(join(ROOT, "fx/manifest.json"), "utf8"));
const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

let total = 0;
for (const e of manifest) {
  if (only.length && !only.includes(e.name)) continue;
  if (e.pixelfx && e.pixelfx !== commit) console.warn(`${e.name}: manifest pinned pixelfx ${e.pixelfx.slice(0, 7)}, rendering with ${commit.slice(0, 7)}`);
  const fx = await loadEffect(e.source, join(PIXELFX, "src/fx"));
  const r = renderFrames(fx, { fps: e.fps, options: e.options, bg: "none" });

  // union bounding box of every frame's visible pixels
  let x0 = r.w, y0 = r.h, x1 = -1, y1 = -1;
  for (const f of r.frames)
    for (let y = 0; y < r.h; y++)
      for (let x = 0; x < r.w; x++)
        if (f.clear[(y * r.w + x) * 4 + 3] > 0) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
  if (x1 < 0) (x0 = y0 = 0), (x1 = y1 = 0);
  x0 = Math.max(0, x0 - PAD), y0 = Math.max(0, y0 - PAD), x1 = Math.min(r.w - 1, x1 + PAD), y1 = Math.min(r.h - 1, y1 + PAD);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const frames = r.frames.map((f) => {
    const clear = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) clear.set(f.clear.subarray(((y + y0) * r.w + x0) * 4, ((y + y0) * r.w + x0 + w) * 4), y * w * 4);
    return { ...f, clear };
  });
  const [ox, oy] = fx.meta.origin;
  const cropped = { ...fx, meta: { ...fx.meta, origin: [ox - x0, oy - y0] } };
  const s = spriteSheet(cropped, { ...r, w, h, frames }, e.name);
  // where the effect's visual middle sits in the frame (pivot + manifest `center` offset); handy for centring on UI
  const [cx, cy] = e.center ?? [0, 0];
  s.json.meta.pixelfx.center = [ox - x0 + cx, oy - y0 + cy];
  s.json.meta.pixelfx.source = e.source;
  s.json.meta.pixelfx.commit = commit;
  s.json.meta.pixelfx.options = e.options ?? {};
  writeFileSync(join(OUT, `${e.name}.png`), s.png);
  writeFileSync(join(OUT, `${e.name}.json`), JSON.stringify(s.json));
  total += s.png.length;
  console.log(`${e.name.padEnd(18)} ${e.source.padEnd(22)} ${w}x${h}  ${r.n}f @${r.fps}  ${fx.meta.loop ? "loop" : "once"}  pivot ${ox - x0},${oy - y0}  center ${ox - x0 + (e.center?.[0] ?? 0)},${oy - y0 + (e.center?.[1] ?? 0)}  ${(s.png.length / 1024).toFixed(1)} KB`);
}
console.log(`total PNG ${(total / 1024).toFixed(1)} KB`);
