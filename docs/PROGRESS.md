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
- [x] Patch-aware A4 audition through the active voice and engine status/error feedback.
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
GitHub file updates were committed and fetched back. A successful GitHub Actions build was observed for Stage 2.7. Stages 2.8–2.9 build and real-browser audio verification are pending. Implementation status is not a substitute for audible verification.

### Block 2.4 — Note and keyboard hardening
**Status:** Implemented and committed; build and real-device input verification pending.
- [x] Expand the on-screen keyboard to 60 chromatic notes across five octaves.
- [x] Add octave shift controls with a bounded ±2-octave range.
- [x] Make the keyboard horizontally scrollable on narrow screens.
- [x] Track active note IDs independently so overlapping inputs do not clear each other's visual state.
- [x] Handle pointer up, cancellation and lost pointer capture; use pointer-specific IDs for simultaneous touches.
- [x] Clear held-note tracking on octave changes, oscillator disable, blur and engine shutdown.
- [ ] Verify multi-touch, rapid retriggering and no stuck notes on desktop and mobile.
- [ ] Run TypeScript type-check and production build.

### Block 2.5 — Real-time filter stage
**Status:** Implemented and committed; production build and audible verification pending.
- [x] Add an independent native BiquadFilterNode to each voice.
- [x] Connect oscillator → amp envelope → oscillator level → filter → master output.
- [x] Add low-pass, high-pass and band-pass modes.
- [x] Connect cutoff (20–20,000 Hz) and resonance (0–100%) controls to the audio engine.
- [x] Smooth cutoff and Q changes on active voices using AudioParam.setTargetAtTime.
- [x] Clamp cutoff below the Nyquist frequency and map resonance to a bounded Q range.
- [x] Disconnect filter nodes when voices finish.
- [ ] Run TypeScript type-check and production build; repair any remaining errors.
- [ ] Audibly verify mode changes, cutoff sweeps and resonance behavior in a browser.

### Block 2.6 — Filter envelope and sound shaping
**Status:** Implemented and committed; build and audible verification pending.
- [x] Add independent per-voice filter ADSR snapshots.
- [x] Add bipolar envelope amount control from −48 to +48 semitones.
- [x] Schedule filter attack and decay at note-on, hold sustain while the key is held, and return to base cutoff during release.
- [x] Preserve the filter envelope's current modulation when the base cutoff changes on held voices.
- [x] Expose filter envelope attack, decay, sustain and release controls.
- [ ] Run TypeScript type-check and production build.
- [ ] Audibly verify positive/negative sweeps, note release, rapid retrigger and polyphonic independence in a browser.

### Block 2.7 — Oscillator B
**Status:** Implemented and committed; build and audible verification pending.
- [x] Add a second oscillator to every voice with independent waveform, level and semitone tuning.
- [x] Add an enable toggle; disabled B contributes zero gain.
- [x] Sum A and B before the shared per-voice amplitude envelope and filter.
- [x] Keep the original oscillator A controls independent.
- [x] Disconnect both oscillators and both source gain nodes during voice cleanup.
- [ ] Run TypeScript type-check and production build.
- [ ] Audibly verify A-only, B-only, layered waveforms, tuning intervals, note release and polyphony in a browser.

### Block 2.8 — Sub oscillator
**Status:** Implemented and committed; production build and audible verification pending.
- [x] Add a dedicated sine sub source tuned exactly one octave below each played note.
- [x] Add independent sub level and enable controls; disabled by default.
- [x] Mix the sub source into the shared per-voice amp envelope and filter.
- [x] Smooth live sub-level and enable changes on active voices.
- [x] Stop and disconnect the sub oscillator and gain node during voice cleanup.
- [ ] Run TypeScript type-check and production build.
- [ ] Audibly verify low-frequency headroom, note tracking, release and polyphonic mix behaviour.

### Block 2.9 — Noise source
**Status:** Implemented and committed; production build and audible verification pending.
- [x] Generate a reusable mono white-noise buffer lazily from the active AudioContext.
- [x] Add one looping noise source per voice with independent level and enable controls.
- [x] Keep noise disabled by default and mix it before the shared amp envelope and filter.
- [x] Smooth live noise level and enable changes on active voices.
- [x] Stop and disconnect each noise source and gain node during voice cleanup.
- [ ] Run TypeScript type-check and production build.
- [ ] Audibly verify noise level, note envelope, filter response and polyphonic mix behaviour.

### Block 2.10 — Oscillator mix and gain staging
**Status:** Implemented and committed; browser audio/headroom verification pending.
- [x] Add a dedicated per-voice source-mix gain stage after A, B, sub and noise level controls.
- [x] Apply RMS-style source compensation when layers are enabled or their levels change, without boosting a single quiet source.
- [x] Smooth compensation updates on active voices to avoid abrupt level jumps.
- [x] Add a master DynamicsCompressorNode safety stage after master volume, with a conservative −3 dB threshold, hard knee and fast attack.
- [x] Route the test tone and synth voices through the same master safety stage.
- [x] Disconnect the new per-voice mix stage during voice cleanup.
- [ ] Audibly verify solo/layered source loudness, transient behavior and polyphonic headroom in a browser; this compressor is not a brickwall limiter.

### Block 2.11 — Oscillator source independence and voice behavior
**Status:** Implemented and committed; build and browser audio verification pending.
- [x] Remove an unused compressor reference identified by the Stage 2.10 CI type-check.
- [x] Make Oscillator A's enable state a true source mute in the audio engine.
- [x] Allow B, Sub or Noise to play when A is disabled, provided at least one enabled source has a non-zero level.
- [x] Keep the keyboard available only when at least one source can produce signal.
- [x] Apply A enable/disable changes live with smoothed gain rather than unnecessarily releasing all held notes.
- [ ] Verify A-only, B-only, Sub-only and Noise-only patches, toggling while held, repeated notes and polyphony in a browser.
- [ ] Confirm TypeScript type-check and production build.


### Block 2.12 — Voice allocation and lifecycle hardening
**Status:** Implemented and committed; CI verification pending; browser audio stress test pending.
- [x] Enforce the eight-voice ceiling against all allocated voices, including voices currently in their release tail.
- [x] Prefer stealing the oldest releasing voice; if none are releasing, steal the oldest held voice.
- [x] Free the allocator slot immediately while the stolen voice fades briefly before its sources stop.
- [x] Centralize source stopping and node disconnection in shared lifecycle helpers.
- [x] Make cleanup idempotent and protect replacement voices that reuse the same note ID.
- [x] Make release-all iteration safe when voice cleanup mutates the map.
- [ ] Stress-test rapid retriggers, overlapping pointer/computer-keyboard notes, repeated note IDs and polyphony in a real browser.
- [ ] Audibly verify voice-steal transitions and absence of clicks/stuck notes.
- [ ] Confirm TypeScript type-check and production build.


### Block 2.13 — Oscillator tuning and pitch performance
**Status:** Implemented and committed; CI verification pending; browser/audio verification pending.
- [x] Separate coarse semitone tuning (±24 st in the UI) from fine tuning (±100 cents) for Oscillator A and B.
- [x] Apply fine-tune and coarse-tune changes smoothly to active voices.
- [x] Add global ±2-semitone pitch bend with a centre/reset control.
- [x] Apply pitch bend to A, B and the octave-down sub source for both held and newly triggered notes.
- [x] Keep A and B tuning independent while the global bend moves all pitched sources together.
- [ ] Audibly verify tuning offsets, octave tracking, bend range/centre and smooth movement in a browser.
- [ ] Test pitch bend while notes are held and during repeated note triggers.
- [ ] Confirm TypeScript type-check and production build.


### Block 2.14 — Unison and detune
**Status:** Implemented and committed; CI verification and browser audio audition pending.
- [x] Add 1/3/5/7-voice unison layers to each logical Oscillator A note voice without increasing the eight-note polyphony allocation count.
- [x] Spread detuned copies symmetrically around the played pitch, with up to 50 cents total outer spread.
- [x] Add stereo panning per unison layer with adjustable width.
- [x] Compensate each layer by 1/√N to reduce level jumps as unison count increases.
- [x] Keep unison layers under the parent voice's envelope, filter, pitch bend, note release and cleanup lifecycle.
- [x] Smooth live detune and width changes; voice-count changes apply to subsequently triggered notes.
- [ ] Verify pitch symmetry, stereo image, gain consistency and CPU use in a real browser.
- [ ] Run type-check and production build.


## Stage 3 — Instrument workflow and performance

### Block 3.1 — Filter-envelope correctness
**Status:** Implemented; CI build passed; browser audio verification pending.
- [x] Move filter ADSR movement to the filter detune parameter so the envelope is linear in cents/semitones.
- [x] Keep live cutoff changes on the base frequency parameter, separate from envelope automation.
- [x] Track release from the current semitone-domain envelope estimate.
- [x] Lower the Init cutoff to 4 kHz to leave headroom for its +24-semitone sweep.
- [x] Randomize each voice's starting offset in the shared noise buffer.
- [ ] Audibly verify knob movement during attack/decay and release-tail continuity.

### Block 3.2 — DSP math and velocity
**Status:** Implemented; unit tests and CI build passed.
- [x] Centralize unison layer pitch/stereo placement calculations.
- [x] Centralize oscillator gain compensation and source-mix recomputation.
- [x] Add per-note velocity scaling to the amp envelope and release estimate.
- [x] Pass pointer pressure through as touch/pen velocity and MIDI note-on velocity through the engine.
- [x] Add unit tests for unison spread, filter ADSR math and velocity scaling.

### Block 3.3 — Patch workflow
**Status:** Implemented; CI verification pending on latest changes.
- [x] Automatically persist the current patch in browser local storage.
- [x] Save and load multiple named user patches locally.
- [x] Export and import versioned JSON patch files with schema validation.
- [x] Confirm before replacing edited settings with a factory preset.
- [x] Add undo for the last factory-preset replacement.

### Block 3.4 — Performance and hardware input
**Status:** Implemented; CI verification pending on latest changes; real-device testing pending.
- [x] Add configurable portamento with legato-only behavior.
- [x] Add global per-voice pan independent of unison.
- [x] Expand the on-screen keyboard to five octaves.
- [x] Add Web MIDI note input with velocity and note-off handling.
- [ ] Test controller hot-plug, channel handling and device compatibility in supported browsers.

### Block 3.5 — Modulation and effects
**Status:** Implemented foundation; CI verification pending on latest changes; audio audition pending.
- [x] Add a sine LFO with rate/depth controls routed to per-voice filter detune.
- [x] Add master-bus soft-clip distortion with 4× oversampling.
- [x] Add feedback delay and generated-impulse convolution reverb.
- [ ] Add more LFO shapes and destinations, plus a user-assignable modulation matrix.
- [ ] Audibly verify effect gain staging, feedback stability, CPU use and modulation depth.

### Block 3.6 — Verification and release housekeeping
**Status:** In progress.
- [x] Add Vitest and DSP math unit tests.
- [x] Run unit tests in GitHub Actions before the production build.
- [ ] Add linting and formatting tooling.
- [ ] Add a LICENSE after the project owner selects the intended license.
- [ ] Complete real-browser/device audio audition and stress testing.
- [ ] Add WAV export and advanced MIDI CC/pitch-bend mapping.
