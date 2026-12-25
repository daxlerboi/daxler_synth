# DAXLER SYNTH

A browser-based synthesizer for expressive electronic sound design, initially focused on Hard House, Donk, Hard Dance, UK Garage and Techno.

## Project status

**Current phase:** Stage 3 — Playable sound-design instrument  
**Implemented:** Dual oscillators, sub and noise sources; per-note velocity; five-octave on-screen keyboard and computer-keyboard input; Web MIDI note input; unison and global voice pan; amp/filter ADSR; detune-based filter envelope; portamento with legato-only mode; a filter LFO; soft-clip distortion, delay and convolution reverb; named local patches, automatic current-patch persistence, JSON import/export, factory-preset confirmation and undo; eight-voice allocation and voice cleanup.

The current engine uses native Web Audio oscillators and filters; it is not yet a wavetable synth. MIDI hardware behavior, audio quality, envelope interactions and effect levels still need real-browser/device testing. CI verifies TypeScript and the production build, not audible correctness.

## Play locally

Requirements: Node.js 18+ and npm.

```bash
npm install
npm run dev
```

1. Open the local Vite URL in a supported browser.
2. Press **Power On**.
3. Hold the on-screen piano keys or use **A W S E D F T G Y H U J K**.
4. Adjust waveform, level, tune and ADSR.
5. Release the key to trigger its release stage.

Use headphones and start with a low master level.

## Current implementation

- Web Audio AudioContext lifecycle, master gain, volume and mute.
- Patch-aware A4 test audition routed through the active voice, envelope, filter and effect chain.
- Per-voice RMS-style source-mix compensation for layered A/B/sub/noise levels, plus a master DynamicsCompressorNode safety stage (not a brickwall limiter).
- Polyphonic native oscillators A and B, an octave-down sine sub source and a looped white-noise source, all routed through shared per-voice amp/filter stages.
- Independent Oscillator B enable, waveform, level and semitone tuning controls; B is disabled by default.
- Dedicated sine sub oscillator fixed one octave below Oscillator A, with independent level and enable controls; disabled by default.
- Per-voice looped white-noise source with independent level and enable controls; disabled by default.
- Sine, sawtooth, square and triangle waveforms.
- Oscillator A unison (1/3/5/7 layers), symmetric detune (0–50 cents), stereo width (0–100%) and per-layer 1/√N gain compensation; voice-count changes apply to new notes while detune/width update held notes.
- Live oscillator waveform, level, enable, coarse semitone and fine cent tuning settings for A and B; global ±2-semitone pitch bend for A, B and Sub. B, Sub and Noise can play without A when enabled with a non-zero level.
- Sixty chromatic on-screen notes across five octaves, octave shifting and computer-keyboard input; pointer pressure is passed as note velocity on touch/pen input.
- Per-note velocity-sensitive amp envelope, plus configurable portamento with legato-only behavior.
- Global voice pan and a filter-targeted sine LFO with rate/depth controls.
- Master soft-clip distortion, feedback delay and generated-impulse convolution reverb.
- Local automatic patch persistence, named save/load, JSON import/export, factory preset overwrite confirmation and undo.
- Strict eight-voice allocation cap; oldest releasing voice is stolen first, otherwise the oldest held voice, with a brief fade and centralized idempotent cleanup.
- Per-voice native Biquad filters with low-pass, high-pass and band-pass modes; smoothed cutoff and resonance controls.
- Still unimplemented: full modulation matrix/routing, additional LFO shapes/destinations, WAV export, and advanced MIDI CC/pitch-bend mapping.

## Documentation

- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Development workflow](docs/DEVELOPMENT_WORKFLOW.md)
- [Implementation progress](docs/PROGRESS.md)

## Verification

The automated suite now includes AudioEngine voice-stealing, note-release, FX-routing, rapid-retrigger and AudioContext restart tests, plus imported-patch parameter-boundary tests. CI also prints the detailed npm audit advisories so dependency risks can be reviewed. These automated checks do not replace listening in a real browser or testing physical MIDI hardware.\n\nThe repository implementation is committed. Run `npm run lint`, `npm test`, `npm run typecheck` and `npm run build`. Use `npm run format` to apply the configured Prettier style; audible behavior must also be tested in a real browser. Do not treat a successful file commit as proof of a successful build or audio test.
