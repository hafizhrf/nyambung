import { createContext, useContext, useEffect, useState } from 'react';

/*
  Chiptune cues rendered with game-sfx (sfx/patches/*.json → public/audio/sfx/*.mp3).
  The files are already loudness-matched (sfx/SOUND_STYLE.md), so every cue shares one gain.
*/
export const cues = [
  'tap', 'toggle', 'open', 'close',
  'submit', 'invalid', 'skip', 'score_low', 'score_mid', 'score_high', 'perfect', 'next', 'results',
  'countdown_tick', 'countdown_go', 'your_turn', 'timer_warn', 'life_lost', 'eliminated', 'answered', 'chat', 'join', 'win',
] as const;
export type Cue = typeof cues[number];
const GAIN = .7;
// Menu cues replace a tap that the same click has just started, so they never stack.
const replacesTap = new Set<Cue>(['toggle', 'open', 'close']);

class GameAudio {
  enabled: boolean;
  private context?: AudioContext;
  private buffers = new Map<Cue, Promise<AudioBuffer>>();
  private sources = new Set<AudioBufferSourceNode>();
  private lastTap?: { source: AudioBufferSourceNode; at: number };
  private generation = 0;

  constructor(enabled: boolean) { this.enabled = enabled; }

  // Called from a user gesture, before awaiting a request, for mobile autoplay rules.
  unlock = () => {
    if (!this.enabled) return;
    try {
      const fresh = !this.context;
      this.context ??= new AudioContext();
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
      if (fresh) for (const cue of cues) void this.buffer(cue).catch(() => {});
    } catch { /* Audio is optional; never interrupt the game. */ }
  };

  private buffer(cue: Cue): Promise<AudioBuffer> {
    let buffer = this.buffers.get(cue);
    if (!buffer) {
      buffer = fetch(`/audio/sfx/${cue}.mp3`)
        .then(response => { if (!response.ok) throw new Error('Audio unavailable'); return response.arrayBuffer(); })
        .then(bytes => this.context!.decodeAudioData(bytes))
        .catch(error => { this.buffers.delete(cue); throw error; });
      this.buffers.set(cue, buffer);
    }
    return buffer;
  }

  play = (cue: Cue) => {
    if (!this.enabled || document.hidden) return;
    this.unlock();
    const context = this.context;
    if (!context) return;
    const generation = this.generation;
    const requestedAt = performance.now();
    void this.buffer(cue).then(buffer => {
      if (!this.enabled || generation !== this.generation || document.hidden || context.state !== 'running' || performance.now() - requestedAt > 1000) return;
      if (replacesTap.has(cue) && this.lastTap && performance.now() - this.lastTap.at < 120) { try { this.lastTap.source.stop(); } catch { /* Already ended. */ } }
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = GAIN;
      source.connect(gain).connect(context.destination);
      source.onended = () => { this.sources.delete(source); source.disconnect(); gain.disconnect(); };
      this.sources.add(source);
      source.start();
      if (cue === 'tap') this.lastTap = { source, at: performance.now() };
    }).catch(() => {});
  };

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  private stop() {
    this.generation++;
    for (const source of this.sources) { try { source.stop(); } catch { /* Already ended. */ } }
    this.sources.clear();
  }

  dispose() { this.stop(); if (this.context) void this.context.close().catch(() => {}); this.context = undefined; this.buffers.clear(); }
}

export function useGameAudio() {
  const [enabled, setEnabled] = useState(() => { try { return localStorage.getItem('nyambung-sound') !== 'off'; } catch { return true; } });
  const [audio] = useState(() => new GameAudio(enabled));
  useEffect(() => () => audio.dispose(), [audio]);
  function toggle() {
    const next = !enabled;
    audio.setEnabled(next);
    setEnabled(next);
    try { localStorage.setItem('nyambung-sound', next ? 'on' : 'off'); } catch { /* Optional preference. */ }
    if (next) audio.play('toggle');
  }
  return { enabled, toggle, unlock: audio.unlock, play: audio.play };
}

/** Lets nested screens (Mabar) play cues without threading props. Silent when no provider. */
export const SoundContext = createContext<(cue: Cue) => void>(() => {});
export const useSound = () => useContext(SoundContext);
