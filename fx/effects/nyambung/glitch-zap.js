// A small "nope" glitch: a hot zigzag snaps across, then torn bands of signal jerk sideways in bursts with
// a pale ghost split off each one, junk blocks blink, and a few dead pixels drop out as it shorts out.
import { Lights, Rng, rng, fit, TAU, WHITE } from "../../core/index.js";

export const meta = {
  name: "Glitch zap",
  desc: "A small error glitch: a hot zigzag snaps across, torn bands jerk sideways in bursts with a pale ghost split off each, junk blocks blink, dead pixels drop out.",
  tags: ["ui", "glitch", "error", "invalid", "zap", "one-shot"],
  size: [96, 40],
  origin: [48, 20],
  duration: 0.55,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#2a0d10", "#6b1d22", "#b8343a", "#ff6b6b", "#ffd9d9", "#ffffff"], width: 28, seed: 5 },
};

// bursts of tearing: [start, end] in seconds; between them the signal holds still
const BURSTS = [[0.02, 0.14], [0.19, 0.27], [0.32, 0.38]];

export function create(o) {
  const C = fit(o.palette, 6), R = new Rng(o.seed), lights = new Lights(), W = o.width;
  lights.add(0, 0, W * 1.4, C[3], 0.55, 0.3);
  lights.add(0, 0, 10, WHITE, 0.5, 0.06);
  // the zigzag: a fixed jagged path from left to right
  const zig = [];
  for (let i = 0; i <= 7; i++) zig.push([-W + (i * 2 * W) / 7, i === 0 || i === 7 ? 0 : (i % 2 ? -1 : 1) * R.range(3, 7)]);
  const dead = Array.from({ length: 9 }, () => ({ x: R.range(-W, W), y: R.range(-8, 8), t0: R.range(0.3, 0.42), vy: R.range(20, 55), life: R.range(0.08, 0.14) }));
  let t = 0;
  return {
    update(dt) {
      t += dt;
      lights.update(dt);
    },
    draw(p) {
      // the zap: white for its first frames, then red, gone by 0.16
      if (t < 0.16) {
        const k = 1 - t / 0.16, hot = t < 0.05;
        const jit = rng(o.seed, Math.floor(t * 30), 3);
        const pts = zig.map(([x, y]) => [x, y + (hot ? 0 : jit.range(-1.5, 1.5))]);
        p.polyline(pts, hot ? WHITE : C[4], 1);
        if (!hot) p.polyline(pts.map(([x, y]) => [x, y + 1]), C[3], k);
        for (const [x, y] of pts) p.glow(x, y, 5, C[3], 0.3 * k);
      }
      // the tears: only inside a burst; a new layout every frame (quantised to 1/30 s)
      const b = BURSTS.findIndex(([a, z]) => t >= a && t < z);
      if (b >= 0) {
        const g = rng(o.seed, Math.floor(t * 30), 17 + b), n = 5 - b;
        for (let i = 0; i < n; i++) {
          const y = Math.round(g.range(-10, 9)), h = g.chance(0.3) ? 2 : 1, w = g.range(8, W * 1.5), x = g.range(-W, W - w * 0.6);
          const off = g.range(2, 5) * (g.chance(0.5) ? 1 : -1);
          p.rect(x + off, y, w, h, C[4], 0.55);           // pale ghost, split off sideways
          p.rect(x, y, w, h, i === 0 && b === 0 ? WHITE : C[3]);
          p.rect(x - off * 0.5, y + h, w * 0.6, 1, C[1]);    // a dark shadow row under it
          p.glowLine(x, y, x + w, y, C[3], 0.18);
        }
        // junk blocks
        for (let i = 0; i < 3 - b; i++) p.rect(g.range(-W, W), g.range(-12, 10), g.int(2, 5), 2, g.chance(0.5) ? C[4] : C[2]);
      }
      // dead pixels dropping out at the end
      for (const d of dead) {
        const a = t - d.t0;
        if (a < 0 || a > d.life) continue;
        p.px(d.x, d.y + d.vy * a, a < d.life * 0.5 ? C[4] : C[2]);
      }
      lights.draw(p);
    },
  };
}
