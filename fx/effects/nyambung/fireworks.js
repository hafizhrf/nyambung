// Little celebration fireworks: shells pop up one after another, each bursting into a sphere of trailing
// stars round a white flash; the stars droop, glitter, crackle into tiny pops and fade.
// Star trails and crackle follow pixelfx's explosions/firework-burst, scaled down for UI.
import { Particles, Lights, P, Rng, fit, ease, sparkle, mix, TAU, WHITE } from "../../core/index.js";

export const meta = {
  name: "Fireworks",
  desc: "Small celebration fireworks: shells pop up one after another and burst into spheres of trailing stars that droop, glitter, crackle into tiny pops and fade.",
  tags: ["ui", "firework", "celebration", "win", "reward", "one-shot"],
  size: [144, 120],
  origin: [72, 112],
  duration: 2.2,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    palette: ["#3a2a0c", "#7a5414", "#c98f1e", "#f2c14e", "#fff2c2", "#ffffff"],
    alt: ["#1c1230", "#3d2a6b", "#7056b8", "#b49cff", "#efe8ff", "#ffffff"],
    shells: 3, spread: 46, radius: 26, seed: 4,
  },
};

const RISE = 0.24, DRAG = 3, G = 70, TRAIL = 0.2, GAP = 0.22;

export function create(o) {
  const A = fit(o.palette, 7), B = fit(o.alt, 7), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [A[6], A[5], A[4], A[3]] }), lights = new Lights();
  // shells: where and when each one bursts; alternating ramps, the first one central and highest
  const shells = Array.from({ length: o.shells }, (_, i) => ({
    t0: i * GAP + (i ? R.range(-0.04, 0.04) : 0),
    x: i === 0 ? 0 : (i % 2 ? -1 : 1) * o.spread * R.range(0.55, 1),
    y: -(i === 0 ? 78 : R.range(52, 70)),
    ramp: i % 2 ? B : A, fired: false,
  }));
  const stars = [], pops = [];
  let t = 0;
  return {
    update(dt) {
      t += dt;
      for (const s of shells) {
        const a = t - s.t0;
        if (a >= RISE && !s.fired) {
          s.fired = true;
          lights.add(s.x, s.y, o.radius * 2.2, s.ramp[4], 0.55, 0.6);
          lights.add(s.x, s.y, 10, WHITE, 0.5, 0.06);
          const n = Math.round(o.radius * 1.15), sp = o.radius * 3.4;
          for (let i = 0; i < n; i++) {
            const z = R.range(-1, 1), an = R.range(0, TAU), q = Math.sqrt(1 - z * z), v = sp * R.range(0.9, 1.06);
            stars.push({ x: s.x, y: s.y, vx: Math.cos(an) * q * v, vy: Math.sin(an) * q * v, life: R.range(0.75, 1.05), age: 0, ramp: s.ramp, big: R.chance(0.2), pts: [], acc: R.next(), seed: R.range(0, 100) });
          }
          for (let i = 0; i < 10; i++) {
            const an = R.range(0, TAU), v = R.range(30, 80);
            ps.spawn(P.SPARK, s.x, s.y, Math.cos(an) * v, Math.sin(an) * v, R.range(0.1, 0.22));
          }
        } else if (a > 0 && a < RISE && R.chance(40 * dt)) {
          const y = s.y * ease.outCubic(a / RISE);
          ps.spawn(P.SPARK, s.x * ease.outCubic(a / RISE) + R.range(-0.5, 0.5), y + 2, R.range(-12, 12), R.range(10, 40), R.range(0.08, 0.18));
        }
      }
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        s.age += dt;
        const k = s.age / s.life;
        if (k >= 1) {
          if (R.chance(0.6)) pops.push({ x: s.x + R.range(-2, 2), y: s.y + R.range(-2, 2), t0: t + R.range(0, 0.1), life: R.range(0.05, 0.1), c: R.chance(0.6) ? WHITE : s.ramp[5], ramp: s.ramp });
          stars.splice(i, 1);
          continue;
        }
        s.vx -= s.vx * DRAG * dt;
        s.vy -= s.vy * DRAG * dt - G * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.pts.push(s.x, s.y, t);
        while (s.pts.length > 3 && t - s.pts[2] > TRAIL) s.pts.splice(0, 3);
        for (s.acc += dt * (k < 0.3 ? 2 : 5); s.acc > 1; s.acc--) ps.spawn(P.STAR, s.x, s.y, R.range(-4, 4), R.range(0, 8), R.range(0.2, 0.45), R.chance(0.5) ? s.ramp[5] : WHITE, 0.5);
      }
      for (let i = pops.length - 1; i >= 0; i--) if (t > pops[i].t0 + pops[i].life) pops.splice(i, 1);
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      for (const s of shells) {
        const a = t - s.t0;
        if (a > 0 && a < RISE) {
          const u = ease.outCubic(a / RISE), x = s.x * u, y = s.y * u;
          p.line(x, y, x - s.x * 0.06, y + 4 + 4 * (1 - u), (q) => (q < 0.3 ? s.ramp[5] : s.ramp[3]));
          p.px(x, y, WHITE);
          p.glow(x, y, 5, s.ramp[4], 0.4);
        }
        const b = a - RISE;
        if (b >= 0 && b < 0.06) p.circle(s.x, s.y, 2.4 - b * 25, WHITE);
        if (b >= 0 && b < 0.18) {
          const L = 12 * (1 - b / 0.18);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.line(s.x, s.y, s.x + dx * L, s.y + dy * L, (q) => (q < 0.35 ? WHITE : s.ramp[5]), (q) => 1 - q);
        }
      }
      for (const s of stars) {
        const k = s.age / s.life, P2 = s.pts, n = P2.length / 3;
        for (let j = n - 1; j > 0; j--) {
          const u = (t - P2[j * 3 + 2]) / TRAIL;
          if (u >= 1) break;
          p.line(P2[j * 3], P2[j * 3 + 1], P2[j * 3 - 3], P2[j * 3 - 2], u < 0.3 ? s.ramp[5] : u < 0.6 ? s.ramp[4] : s.ramp[3], Math.pow(1 - u, 0.8) * (1.3 - k * 0.6));
        }
        if (k > 0.7 && Math.sin(t * 60 + s.seed) < -0.2) continue;
        p.px(s.x, s.y, s.age < 0.04 ? WHITE : k < 0.5 ? s.ramp[6] : s.ramp[5]);
        if (s.big && k < 0.5 && s.age > 0.05) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(s.x + dx, s.y + dy, s.ramp[5]);
        p.glow(s.x, s.y, s.big ? 6 : 4, s.ramp[4], (s.big ? 0.6 : 0.4) * (1 - k * 0.6) * Math.min(1, s.age / 0.15));
      }
      for (const q of pops) {
        const u = (t - q.t0) / q.life;
        if (u < 0 || u > 1) continue;
        sparkle(p, q.x, q.y, 2.2 * Math.sin(Math.PI * u), q.c, mix(q.c, q.ramp[3], 0.5), 0.4);
      }
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
