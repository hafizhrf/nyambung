// A small UI pop: a white flash with a cross of light, a thin ring snapping out ahead of a softer one, a few
// twinkles thrown out on curving paths that brake and wink out. Scales with `radius`.
// The pop (flash, ring, twinkles with short trails) follows Sprite Fusion's open-source pickup
// (https://www.spritefusion.com/pixel-art-vfx/pickup), MIT License, Copyright (c) 2026 Hugo Duprez.
import { Lights, Rng, fit, ease, TAU, WHITE } from "../../core/index.js";
import { glint } from "../pickups/_lib.js";

export const meta = {
  name: "Pop",
  desc: "A small UI pop: a white flash and a cross of light, a thin ring snapping out ahead of a softer one, a few twinkles thrown out that brake and wink out.",
  tags: ["ui", "pop", "burst", "sparkle", "button", "one-shot"],
  size: [96, 96],
  origin: [48, 48],
  duration: 0.7,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#3a2a0c", "#7a5414", "#c98f1e", "#f2c14e", "#fff2c2", "#ffffff"], radius: 14, stars: 8, rays: true, seed: 3 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), lights = new Lights(), RAD = o.radius;
  lights.add(0, 0, RAD * 1.8, C[4], 0.7, 0.25);
  lights.add(0, 0, RAD * 0.7, WHITE, 0.6, 0.06);
  const stars = Array.from({ length: o.stars }, (_, i) => {
    const a = (i / o.stars) * TAU + R.range(-0.25, 0.25), sp = RAD * R.range(5.2, 7.6) * (i % 3 === 0 ? 1.1 : 0.9);
    return { x: 0, y: 0, a, sp, turn: (i % 2 ? 1 : -1) * R.range(2, 4.5), life: R.range(0.38, 0.6), age: 0, size: i % 3 === 0 ? Math.min(3, 1.2 + RAD / 10) : R.range(1, 1.8), tr: [], c: i % 4 === 0 ? WHITE : i % 2 ? C[6] : C[5], ph: R.range(0, TAU) };
  });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      for (const s of stars) {
        if (s.age > s.life) continue;
        s.age += dt;
        s.tr.unshift([s.x, s.y]);
        if (s.tr.length > 3) s.tr.pop();
        s.a += s.turn * dt * Math.max(0, 1 - s.age * 2);
        s.sp -= s.sp * 5.5 * dt;
        s.x += Math.cos(s.a) * s.sp * dt;
        s.y += Math.sin(s.a) * s.sp * dt + 8 * s.age * dt;
      }
      lights.update(dt);
    },
    draw(p) {
      // the hero frame: a white disc, then a cross of light that shrinks away
      if (t < 0.05) p.circle(0, 0, RAD * 0.3 * (1 - t / 0.05) + 1, WHITE);
      if (o.rays && t < 0.13) {
        const k = 1 - t / 0.13, L = RAD * 1.4 * ease.outCubic(Math.min(1, t / 0.03 + 0.4)) * k;
        for (const [dx, dy, l] of [[1, 0, 1], [-1, 0, 1], [0, 1, 0.6], [0, -1, 0.6]])
          p.line(0, 0, dx * L * l, dy * L * l, (u) => (u < 0.3 ? WHITE : u < 0.65 ? C[6] : C[5]), (u) => (u < 0.5 ? 1 : (1 - u) * 2) * (0.5 + k));
        p.glow(0, 0, RAD * 0.8 * k + 3, C[5], 0.5 * k);
      }
      // a thin ring snapping out, a softer ring following
      const u1 = t / 0.26;
      if (u1 < 1) {
        const r = 2 + RAD * ease.outExpo(u1);
        p.ring(0, 0, r, 1, u1 < 0.3 ? WHITE : C[6], 1.3 - u1 * 1.2);
        p.glowRing(0, 0, r, 3, C[5], 0.35 * (1 - u1));
      }
      const u2 = (t - 0.03) / 0.36;
      if (u2 > 0 && u2 < 1) p.ring(0, 0, 1.5 + RAD * 0.65 * ease.outCubic(u2), Math.max(1, 2.2 * (1 - u2)), C[5], 1 - u2);
      // twinkles with short trails, flickering as they wink out
      for (const s of stars) {
        if (s.age > s.life) continue;
        const k = 1 - s.age / s.life, tw = 0.65 + 0.35 * Math.sin(s.age * 30 + s.ph);
        s.tr.forEach(([x, y], i) => i > 0 && p.dot(x, y, i < 2 ? C[5] : C[4], (1 - i / 3) * k * 1.4));
        if (k < 0.3 && Math.sin(s.age * 50 + s.ph) < 0) continue;
        glint(p, s.x, s.y, Math.round(s.size * tw * Math.min(1, k * 2.5)), s.c, 0.4 * k);
      }
      lights.draw(p);
    },
  };
}
