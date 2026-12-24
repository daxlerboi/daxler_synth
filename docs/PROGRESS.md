# Development Progress

## Stage 0 — Requirements and architecture

**Status:** Documentation baseline committed.

- [x] Define product goals and non-goals.
- [x] Define the initial technology choices.
- [x] Define UI/application/audio separation.
- [x] Define staged delivery roadmap.
- [x] Define block-based verification workflow.

## Stage 1 — Project foundation and UI shell

**Status:** UI implementation blocks 1.1–1.4 committed; automated and browser verification still pending.

- [x] Vite + React + TypeScript scaffold and responsive workspace.
- [x] Reusable knobs, sliders, toggles, selectors and waveform preview.
- [x] Synth / Mod / FX navigation and preset placeholder selector.
- [x] Basic accessibility and pointer interaction hardening.
- [ ] Confirm production build and type-check.
- [ ] Verify controls and responsive layout in a real browser.

## Stage 2 — Audio engine foundation

### Block 2.1 — Web Audio lifecycle and master output

**Status:** Implemented and committed; audible browser verification pending.

- [x] Add an isolated AudioEngine class outside React components.
- [x] Create/resume AudioContext only from the explicit Power On user action.
- [x] Route audio through a dedicated master GainNode to the destination.
- [x] Add smoothed master volume and mute controls.
- [x] Add a short, low-level 440 Hz test tone to verify the output graph.
- [x] Add engine status, startup error feedback and Power Off cleanup.
- [x] Keep oscillator/filter UI parameters explicitly disconnected from the audio engine.
- [ ] Verify audible test tone in a supported browser and on a real device.
- [ ] Confirm engine stop/restart and mute/volume behaviour.
- [ ] Confirm production build and type-check.

## Verification log

Repository writes were committed and fetched back. No successful CI run, local production build, or real-browser audio test has been observed. The test-tone implementation is present, but do not claim it has been heard until manually verified.

### Next block — 2.2: First playable oscillator

Build a minimal voice path that creates and releases an oscillator through the engine, then connect waveform, tune and level controls. Add note-on/note-off handling only after the engine lifecycle is verified.
