# Sound style: Nyambung

Read this before making or changing any sound for this project. Every new sound should feel like it belongs to the same family as these.

## Identity
- **Game:** Indonesian daily word-connection game (solo daily puzzle + "Mabar" multiplayer word arena). Players type words that connect; answers are scored.
- **Style:** retro / chiptune (dark retro arcade / CRT pixel look)
- **Mood:** playful, quick, encouraging; never punishing
- **Engine:** Web, Vite + React, Web Audio buffers (audio folder: `apps/web/public/audio/sfx/`, MP3 mono 112 kbps). Cues are played from `apps/web/src/sound.ts` (previously Kenney `click1`/`switch*` WAVs in `apps/web/public/audio/kenney/`).

## Palette
- **Sources:** `square` (duty 0.5 for lead, 0.25 for UI/harmony, 0.125 for chirps and sparkle), `triangle` (an octave below as bass/body, or alone for soft cues), `noise` (short high-passed ticks, one band-passed swish). No sine, no FM, no saw.
- **Materials in the world:** none; abstract arcade feedback.
- **Music key / tempo:** no music yet. All pitched notes are **C major pentatonic** (C D E G A). Up = good, down = bad/close; good outcomes land on C.
- **Space:** dry, no reverb.
- Square layers low-passed at 3.5-8 kHz; master high-pass 150-300 Hz on UI (60-100 Hz on low fail sounds).

## Loudness ladder (master.lufs, peak -1 dBFS)
| Tier | LUFS | Sounds |
|---|---|---|
| Rewards / stingers | -14 / -15 | perfect, results, win, score_high, countdown_go, life_lost, eliminated |
| Feedback | -16 to -18 | submit, invalid (-17), skip (-18), score_low, score_mid, countdown_tick, your_turn, next (-18), join (-18) |
| UI | -21 / -22 | tap, toggle, open, close, answered, chat (-22) |
| Repeating tick | -24 | timer_warn |

## Sound list
Patches: `sfx/patches/<name>.json`. Previews and spectrograms: `sfx/preview/` (gitignored). Sequence of all: `sfx/preview/all_sfx_seq.wav`.

| Name | Event | Status |
|---|---|---|
| tap, toggle, open, close | generic UI | done |
| submit, invalid, skip, score_low, score_mid, score_high, perfect, next, results | solo game | done |
| countdown_tick, countdown_go, your_turn, timer_warn, life_lost, eliminated, answered, chat, join, win | mabar | done |

## Decisions
- 2026-11-30 family: chiptune, C major pentatonic, dry; replaces Kenney clicks.
- 2026-11-30 tap: C6 quarter-duty blip + noise tick, 36 ms, -21 LUFS.
- 2026-11-30 toggle: G5 -> C6 two quick quarter-duty steps, 123 ms, -21.
- 2026-11-30 open: rising C5-E5-G5-C6 run at 30 ms/note, 166 ms, -21.
- 2026-11-30 close: mirror of open, falling C6-G5-E5-C5, 151 ms, -21.
- 2026-11-30 submit: noise tick + G5 -> C6 square with triangle octave below, 184 ms, -16.
- 2026-11-30 invalid: low quarter-duty E3 -> C3 buzz, LP 2 kHz, 247 ms, -17 so it is not punishing.
- 2026-11-30 skip: band-pass noise swish 3 kHz -> 600 Hz + falling eighth-duty square, 159 ms, -18.
- 2026-11-30 score_low: single E5 (not resolved to C, modest), 191 ms, -16.
- 2026-11-30 score_mid: E5 -> G5, 289 ms, -16.
- 2026-11-30 score_high: E5-G5-C6 landing on C, 397 ms, -15.
- 2026-11-30 perfect: C5-E5-G5-A5-C6 arpeggio + eighth-duty C7/E7/G7 sparkle run, 706 ms, -14.
- 2026-11-30 next: eighth-duty G5 -> C6 sweep, 77 ms, -18.
- 2026-11-30 results: C5-E5-G5, E5-G5, held C6 over G5 + triangle bass, 1.43 s, -14.
- 2026-11-30 countdown_tick: A5 beep, short hold + decay (crest fix from first render), 92 ms, -16.
- 2026-11-30 countdown_go: A6 (octave of tick), longer decay, 380 ms, -15.
- 2026-11-30 your_turn: C6 -> G6 quarter-duty call, 313 ms, -16.
- 2026-11-30 timer_warn: soft triangle C5 tick, 47 ms, -24, kept low and dull because it repeats each second.
- 2026-11-30 life_lost: G4-E4-C4 stepped fall with droop + noise burst, 248 ms, -15.
- 2026-11-30 eliminated: slow G4-E4-D4-C4 then C4 -> C3 droop, 1.04 s, -15.
- 2026-11-30 answered: soft triangle E5 -> A5, 156 ms, -21 (quieter than submit).
- 2026-11-30 chat: eighth-duty G5 -> G6 chirp, 35 ms, -22.
- 2026-11-30 join: triangle C5 -> G5 with quiet square octave, 329 ms, -18.
- 2026-11-30 win: G4-C5-E5-G5, E5-G5, held C6/G5/E5 chord with late vibrato, triangle bass, 1.81 s, -14.
