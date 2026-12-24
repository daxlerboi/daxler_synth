# DAXLER SYNTH

A browser-based wavetable synthesizer focused on expressive electronic sound design, with an initial emphasis on Hard House, Donk, Hard Dance, UK Garage and Techno.

## Project status

**Current phase:** Stage 1 — Application foundation  
**Completed:** Stage 0 documentation baseline; Stage 1 initial Vite/React/TypeScript scaffold  
**Default branch:** `main`

This project is being developed in small, verifiable blocks. Each block must be implemented, tested, documented and committed before the next dependent block begins.

## Product principles

- Real sound generation: controls must affect the audio engine, not just the UI.
- Audio/UI separation: React renders controls; the audio engine owns synthesis and timing.
- Progressive complexity: establish a reliable playable synth before advanced wavetable and modulation features.
- Browser-first: no backend is required for the initial instrument.
- Verifiable changes: every block has explicit acceptance criteria and a Git checkpoint.

## Roadmap

1. Requirements and architecture
2. Project foundation and UI shell
3. Audio engine foundation
4. Keyboard and note handling
5. Oscillators and voice architecture
6. Envelopes and filters
7. Wavetable system
8. LFO and modulation
9. Effects
10. Presets and state persistence
11. MIDI and WAV export
12. Performance, compatibility and deployment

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

## Development status

The repository contains the project specification, development workflow, initial Vite configuration and a responsive React application shell. The audio engine has not been implemented yet. The next block is reusable UI primitives and the initial workspace layout.
