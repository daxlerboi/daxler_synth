# DAXLER SYNTH

A browser-based synthesizer for expressive electronic sound design, initially focused on Hard House, Donk, Hard Dance, UK Garage and Techno.

## Project status

**Current phase:** Stage 2 — Audio engine  
**Implemented:** Web Audio lifecycle, master output, polyphonic basic oscillator, live waveform/level/tune controls, on-screen keyboard and computer-keyboard note input.

The current oscillator is a first playable foundation, not the finished wavetable instrument. Filter, modulation, effects and preset loading are not connected yet. Production build and audible browser verification remain pending.

## Play locally

Requirements: Node.js 18+ and npm.

```bash
npm install
npm run dev
```

1. Open the local Vite URL in a supported browser.
2. Press **Power On**.
3. Hold the on-screen piano keys or use **A W S E D F T G Y H U J K**.
4. Change waveform, level and tune while playing.
5. Release the key to trigger the note release.

Use headphones and start with a low master level.

## Current implementation

- Web Audio AudioContext lifecycle, master gain, volume and mute.
- Short 440 Hz test tone.
- Polyphonic native oscillators with note-on/note-off and short gain ramps.
- Sine, sawtooth, square and triangle waveforms.
- Live oscillator waveform, level and semitone tune settings.
- Thirteen on-screen notes and computer-keyboard input.
- Explicitly unimplemented: filter, ADSR controls, modulation, effects, real preset loading, MIDI and WAV export.

## Documentation

- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Development workflow](docs/DEVELOPMENT_WORKFLOW.md)
- [Implementation progress](docs/PROGRESS.md)

## Verification

The repository implementation is committed. Run npm run typecheck and npm run build; audible behavior must also be tested in a real browser. Do not treat a successful file commit as proof of a successful build or audio test.
