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
- [x] Add polyphonic oscillator voices to the isolated audio engine.
- [x] Implement note-on and note-off with short attack and release ramps.
- [x] Implement sine, sawtooth, square and triangle oscillator types.
- [x] Connect oscillator waveform, level and semitone tune controls to live voices.
- [x] Add a 13-note on-screen keyboard with pointer/touch note handling.
- [x] Add computer-keyboard mapping: A W S E D F T G Y H U J K.
- [x] Release held computer notes on keyup and window blur.
- [x] Release voices and close the context on Power Off.
- [x] Keep filter controls explicitly labelled as not yet connected.
- [ ] Run TypeScript type-check and production build.
- [ ] Verify polyphony, note release, pitch, waveform changes and mobile touch in a real browser.
- [ ] Confirm no stuck notes after tab switching, blur or Power Off.

## Verification log
GitHub file updates were committed and fetched back. No successful CI run, local build, or real-browser audio test has been observed. The code implements the playable oscillator path, but audible behavior remains unverified until tested in a browser.

### Next block — 2.3: Voice and envelope refinement
Add a proper per-voice amplitude envelope with attack, decay, sustain and release controls, deterministic voice cleanup and a sensible polyphony limit. Then begin keyboard refinements and oscillator expansion.
