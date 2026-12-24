# DAXLER SYNTH

A browser-based synthesizer for expressive electronic sound design, initially focused on Hard House, Donk, Hard Dance, UK Garage and Techno.

## Project status

**Current phase:** Stage 2 — Audio engine  
**Implemented:** Web Audio lifecycle and master output; polyphonic dual-oscillator voice; independent A/B waveform, level, coarse semitone and fine cent tuning controls; global ±2-semitone pitch bend; Oscillator A unison from 1 to 7 voices with detune, stereo width and gain compensation; a dedicated octave-down sub oscillator and looped white-noise source, each with independent level and enable controls; on-screen and computer-keyboard input; per-voice ADSR envelope; strict eight-voice allocation ceiling with deterministic voice stealing and centralized cleanup; three-octave keyboard with octave shifting and hardened pointer/note tracking; per-voice low-pass/high-pass/band-pass filters with live cutoff/resonance and bipolar filter ADSR modulation.

The current oscillator and native filter are playable foundations, not the finished wavetable instrument. Modulation, effects and real preset loading are not connected yet. CI build verification is tracked per commit; real-browser audio audition and voice-stress verification remain pending.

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
- Short 440 Hz test tone routed through the master output chain.
- Per-voice RMS-style source-mix compensation for layered A/B/sub/noise levels, plus a master DynamicsCompressorNode safety stage (not a brickwall limiter).
- Polyphonic native oscillators A and B, an octave-down sine sub source and a looped white-noise source, all routed through shared per-voice amp/filter stages.
- Independent Oscillator B enable, waveform, level and semitone tuning controls; B is disabled by default.
- Dedicated sine sub oscillator fixed one octave below Oscillator A, with independent level and enable controls; disabled by default.
- Per-voice looped white-noise source with independent level and enable controls; disabled by default.
- Sine, sawtooth, square and triangle waveforms.
- Oscillator A unison (1/3/5/7 layers), symmetric detune (0–50 cents), stereo width (0–100%) and per-layer 1/√N gain compensation; voice-count changes apply to new notes while detune/width update held notes.
- Live oscillator waveform, level, enable, coarse semitone and fine cent tuning settings for A and B; global ±2-semitone pitch bend for A, B and Sub. B, Sub and Noise can play without A when enabled with a non-zero level.
- Thirty-six chromatic on-screen notes across three octaves, octave shifting and computer-keyboard input.
- Per-voice attack, decay, sustain and release envelope.
- Strict eight-voice allocation cap; oldest releasing voice is stolen first, otherwise the oldest held voice, with a brief fade and centralized idempotent cleanup.
- Per-voice native Biquad filters with low-pass, high-pass and band-pass modes; smoothed cutoff and resonance controls.
- Explicitly unimplemented: modulation, effects, real preset loading, MIDI input and WAV export.

## Documentation

- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Development workflow](docs/DEVELOPMENT_WORKFLOW.md)
- [Implementation progress](docs/PROGRESS.md)

## Verification

The repository implementation is committed. Run `npm run typecheck` and `npm run build`; audible behavior must also be tested in a real browser. Do not treat a successful file commit as proof of a successful build or audio test.
