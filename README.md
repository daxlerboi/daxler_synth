# DAXLER SYNTH

A browser-based wavetable synthesizer focused on expressive electronic sound design, with an initial emphasis on Hard House, Donk, Hard Dance, UK Garage and Techno.

## Project status

**Current phase:** Stage 1 — Application foundation  
**Completed:** Stage 0 documentation; Stage 1.1 scaffold; Stage 1.2 controls; Stage 1.3 workspace; Stage 1.4 control hardening  
**Default branch:** `main`

The interface is an early prototype. Audio generation is not implemented yet, and preset names are placeholders rather than playable patches.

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
- Modulation and effects sections are layout placeholders.
- Controls update interface state only; the audio engine is not connected.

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
