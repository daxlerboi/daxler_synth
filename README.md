# DAXLER SYNTH

A browser-based wavetable synthesizer focused on expressive electronic sound design, with an initial emphasis on Hard House, Donk, Hard Dance, UK Garage and Techno.

## Project status

**Current phase:** Stage 0 — Product requirements and technical architecture  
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

## Documentation

- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Development workflow](docs/DEVELOPMENT_WORKFLOW.md)

## Development status

No synthesizer functionality has been implemented yet. The repository currently contains the planning baseline; implementation starts with the project scaffold after the architecture is reviewed.
