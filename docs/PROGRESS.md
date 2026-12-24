# Development Progress

## Stage 0 — Requirements and architecture
**Status:** Documentation baseline committed.
- [x] Define product goals, non-goals, technology and architecture.
- [x] Define staged delivery and verification workflow.

## Stage 1 — Project foundation and UI shell
**Status:** Implemented; production build and browser QA pending.
- [x] Vite + React + TypeScript scaffold and responsive workspace.
- [x] Reusable knobs, sliders, toggles, selectors and waveform preview.
- [x] Synth / Mod / FX navigation and preset placeholder selector.
- [x] Basic accessibility and pointer interaction hardening.
- [ ] Confirm production build and type-check.
- [ ] Verify responsive layout and controls in a real browser.

## Stage 2 — Audio engine

### Block 2.1 — Web Audio lifecycle and master output
**Status:** Implemented; audible verification pending.
- [x] Explicit user-gesture AudioContext startup and resume.
- [x] Master GainNode, volume and mute.
- [x] 440 Hz test tone and engine status/error feedback.
- [x] Power Off closes the AudioContext.
- [ ] Verify audible test tone and engine restart in a real browser.

### Block 2.2 — First playable oscillator
**Status:** Implemented and committed; production build and audible verification pending.
- [x] Polyphonic native oscillator voices and note-on/note-off.
- [x] Sine, sawtooth, square and triangle waveforms.
- [x] Live waveform, level and semitone tune controls.
- [x] 13-note on-screen keyboard and computer-keyboard input.
- [x] Release held computer notes on keyup and window blur.
- [ ] Verify polyphony, pitch, waveform changes and mobile touch in browser.

### Block 2.3 — ADSR and voice management
**Status:** Implemented and committed; production build and audible verification pending.
- [x] Per-voice attack, decay, sustain and release gain automation.
- [x] UI controls for attack (0–2000 ms), decay (0–3000 ms), sustain (0–100%) and release (5–4000 ms).
- [x] Envelope settings are snapshotted per voice; changes affect subsequently triggered notes.
- [x] Separate envelope and oscillator-level gain stages.
- [x] Eight-voice polyphony cap with deterministic oldest-active-voice release.
- [x] Voice cleanup disconnects oscillator and gain nodes after release.
- [x] Release-all behavior remains available for blur and oscillator disable.
- [ ] Verify envelope curves, rapid retrigger, voice stealing and no stuck notes in browser.
- [ ] Run TypeScript type-check and production build.

## Verification log
GitHub file updates were committed and fetched back. No successful CI run, local build, or real-browser audio test has been observed. Implementation status is not a substitute for audible verification.

### Next block — 2.4: Note and keyboard hardening
Add robust pointer cancellation and key lifecycle handling, octave controls and visual voice feedback. Then implement the first real filter stage.
