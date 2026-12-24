# DAXLER SYNTH

A browser-based wavetable synthesizer focused on expressive electronic sound design, with an initial emphasis on Hard House, Donk, Hard Dance, UK Garage and Techno.

## Project status

**Current phase:** Stage 2 — Audio engine foundation  
**Completed:** Stage 0 documentation; Stage 1 UI foundation; Stage 2.1 Web Audio lifecycle and master output implementation  
**Default branch:** `main`

The Web Audio engine can be started from the explicit Power On control. A short 440 Hz test tone is available to check the output route. The tone and engine have not yet been manually verified in a real browser. Oscillator and filter workspace controls are still UI prototypes.

## Product principles

- Real sound generation: controls must affect the audio engine, not just the UI.
- Audio/UI separation: React renders controls; the audio engine owns synthesis and timing.
- Progressive complexity: establish a reliable playable synth before advanced wavetable and modulation features.
- Browser-first: no backend is required for the initial instrument.
- Verifiable changes: every block has explicit acceptance criteria and a Git checkpoint.

## Current interface

- Synth workspace with oscillator A and filter control prototypes.
- Preset selector with placeholder patch names (preset loading is not implemented).
- Synth / Mod / FX navigation.
- Master output gain and mute controls.
- Power On / Power Off AudioContext lifecycle controls.
- Short 440 Hz test tone for output-path verification.
- Modulation and effects sections are layout placeholders.

## Run locally

Requirements: Node.js 18 or newer and npm.

```bash
npm install
npm run dev
```

Production verification:

```bash
npm run typecheck
npm run build
npm run preview
```

## Documentation

- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Development workflow](docs/DEVELOPMENT_WORKFLOW.md)
- [Implementation progress](docs/PROGRESS.md)
