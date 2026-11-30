// A subtle loop for framing a title: four-point glints wink in and out at seeded spots on an ellipse round it,
// a few pinprick motes blink between them. Pure function of time, so it loops with no seam.
import { cycle, fit, TAU, WHITE } from "../../core/index.js";
import { glint } from "../pickups/_lib.js";

export const meta = {
  name: "Twinkle",
  desc: "A subtle loop round a title: four-point glints wink in and out at spots on an ellipse round it, pinprick motes blink between them.",
  tags: ["ui", "sparkle", "twinkle", "logo", "title", "loop"],
  size: [104, 48],
  origin: [52, 24],
  duration: 2.4,
  loop: true,
  fps: 30,
  bg: "dark",
  options: { palette: ["#3a2a0c", "#7a5414", "#c98f1e", "#f2c14e", "#fff2c2", "#ffffff"], count: 9, motes: 10, rx: 44, ry: 17, seed: 7 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 6), D = meta.duration;
  // glints: grow fast, hold a beat, shrink slow; every third one is a big one
  cycle(t, D, o.count, o.seed, (g) => 0.55 + g.next() * 0.35, (age, L, r, i) => {
    const a = r.range(0, TAU), d = r.range(0.78, 1.05), x = Math.cos(a) * o.rx * d, y = Math.sin(a) * o.ry * d;
    const u = age / L, s = u < 0.25 ? u / 0.25 : Math.pow(1 - (u - 0.25) / 0.75, 1.4);
    const big = i % 3 === 0, arm = Math.round(s * (big ? 4 : 2.4));
    const c = s > 0.7 ? C[4] : s > 0.35 ? C[3] : C[2];
    if (arm < 1) { if (s > 0.05) p.px(x, y, C[3]); return; }
    glint(p, x, y - u * 1.5, arm, c, (big ? 0.35 : 0.22) * s, s > 0.7 ? C[3] : C[2]);
  });
  // motes: single pixels that blink once
  cycle(t, D, o.motes, o.seed + 31, (g) => 0.3 + g.next() * 0.3, (age, L, r) => {
    const a = r.range(0, TAU), d = r.range(0.55, 1.15), x = Math.cos(a) * o.rx * d, y = Math.sin(a) * o.ry * d;
    const u = age / L, k = Math.sin(Math.PI * u);
    p.px(x, y, k > 0.6 ? C[4] : C[2]);
    p.glow(x + 0.5, y + 0.5, 3, C[3], 0.15 * k);
  });
}
