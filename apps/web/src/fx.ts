/*
  Pixel effects player. Sheets are rendered ahead of time from pixelfx (see fx/manifest.json and
  scripts/render-fx.mjs) into public/fx/<name>.png|json. One fixed, pointer-transparent canvas draws
  every running effect, scaled up with nearest-neighbour so the pixels stay crisp.
  Nothing is created until an effect plays, and nothing plays when Motion is off, the system asks for
  reduced motion, or the tab is hidden.
*/
export type FxName =
  | 'logo-sparkle' | 'submit-impact' | 'score-low' | 'score-mid' | 'score-high' | 'perfect'
  | 'skip-smoke' | 'invalid-glitch' | 'results-fireworks' | 'countdown-pop' | 'answered-sparkle'
  | 'heart-break' | 'eliminated-poof' | 'winner-fireworks';

interface Sheet { image: HTMLImageElement; fps: number; loop: boolean; frames: number; width: number; height: number; columns: number; center: [number, number] }
interface Running { sheet: Sheet; target: Element | null; x: number; y: number; scale: number; started: number; stopped: boolean }
export interface FxOptions { scale?: number; /** Offset from the anchor's centre, in CSS pixels. */ dx?: number; dy?: number }
export interface FxHandle { stop(): void }

const sheets = new Map<FxName, Promise<Sheet>>();
const running = new Set<Running>();
let canvas: HTMLCanvasElement | null = null;
let frame = 0;

export function fxEnabled() {
  if (typeof window === 'undefined' || document.hidden) return false;
  if (document.documentElement.dataset.motion === 'off') return false;
  return !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function load(name: FxName): Promise<Sheet> {
  let sheet = sheets.get(name);
  if (!sheet) {
    sheet = Promise.all([
      fetch(`/fx/${name}.json`).then(response => { if (!response.ok) throw new Error('Effect unavailable'); return response.json(); }),
      new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = `/fx/${name}.png`; }),
    ]).then(([data, image]) => {
      const meta = data.meta.pixelfx;
      return { image, fps: meta.fps, loop: !!meta.loop, frames: meta.frames, width: meta.frameSize[0], height: meta.frameSize[1], columns: meta.columns, center: meta.center ?? meta.pivot };
    }).catch(error => { sheets.delete(name); throw error; });
    sheets.set(name, sheet);
  }
  return sheet;
}

/** Fetch sheets early (after a user gesture) so the first hit is not late. */
export function preloadFx(...names: FxName[]) { for (const name of names) void load(name).catch(() => {}); }

function ensureCanvas() {
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.className = 'fx-layer';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  return canvas;
}

function defaultScale() { return innerWidth < 600 ? 2 : 3; }

function tick(now: number) {
  frame = 0;
  if (!canvas) return;
  if (!fxEnabled()) { clearAll(); return; }
  const ratio = devicePixelRatio || 1;
  const width = Math.round(innerWidth * ratio), height = Math.round(innerHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const context = canvas.getContext('2d')!;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, width, height);
  context.imageSmoothingEnabled = false;
  for (const item of running) {
    const { sheet } = item;
    let index = Math.floor((now - item.started) / 1000 * sheet.fps);
    if (sheet.loop) index %= sheet.frames;
    if (item.stopped || index >= sheet.frames) { running.delete(item); continue; }
    if (index < 0) continue;
    let { x, y } = item;
    if (item.target) {
      if (!item.target.isConnected) { running.delete(item); continue; }
      const box = item.target.getBoundingClientRect();
      x += box.left + box.width / 2; y += box.top + box.height / 2;
    }
    // Snap to whole device pixels at the effect's own pixel grid.
    const pixel = Math.max(1, Math.round(item.scale * ratio));
    const left = Math.round(x * ratio - sheet.center[0] * pixel), top = Math.round(y * ratio - sheet.center[1] * pixel);
    context.drawImage(sheet.image, (index % sheet.columns) * sheet.width, Math.floor(index / sheet.columns) * sheet.height, sheet.width, sheet.height, left, top, sheet.width * pixel, sheet.height * pixel);
  }
  if (running.size) frame = requestAnimationFrame(tick);
  else context.clearRect(0, 0, width, height);
}

function schedule() { if (!frame) frame = requestAnimationFrame(tick); }

function clearAll() {
  running.clear();
  if (canvas) { canvas.remove(); canvas = null; }
}

/**
 * Play an effect centred on an element (it follows the element while it runs) or on a viewport point.
 * Returns a handle; loops run until stopped or until their element leaves the page.
 */
export function playFx(name: FxName, anchor: Element | { x: number; y: number } | null | undefined, options: FxOptions = {}): FxHandle {
  const handle: Running = { sheet: undefined as unknown as Sheet, target: null, x: options.dx ?? 0, y: options.dy ?? 0, scale: options.scale ?? defaultScale(), started: 0, stopped: false };
  if (!anchor || !fxEnabled()) return { stop() { handle.stopped = true; } };
  if (anchor instanceof Element) handle.target = anchor; else { handle.x += anchor.x; handle.y += anchor.y; }
  void load(name).then(sheet => {
    if (handle.stopped || !fxEnabled()) return;
    handle.sheet = sheet; handle.started = performance.now();
    ensureCanvas(); running.add(handle); schedule();
  }).catch(() => { /* Effects are decoration; never interrupt the game. */ });
  return { stop() { handle.stopped = true; } };
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearAll(); });
  new MutationObserver(() => { if (!fxEnabled()) clearAll(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
}
