# DAXLER SYNTH — Technical Specification

**Document status:** Initial architecture baseline  
**Version:** 0.1.0  
**Product:** DAXLER SYNTH  
**Repository:** https://github.com/daxlerboi/daxler_synth

## 1. Product definition

DAXLER SYNTH is a browser-based polyphonic synthesizer for electronic music producers. Its initial sound-design priorities are Hard House, Donk, Hard Dance, UK Garage and Techno.

The first release is a web instrument, not a VST3/AU plugin. A native plugin would be a separate future product.

### Product goals

1. Generate sound in real time in supported browsers.
2. Provide a playable virtual keyboard and computer-keyboard input.
3. Offer two independently configurable oscillators, a sub oscillator and noise.
4. Shape voices with amplitude envelopes and filters.
5. Grow into a wavetable synthesizer with modulation and effects.
6. Save and restore complete presets locally.
7. Support MIDI input and WAV export in later milestones.

### Non-goals for the first MVP

- VST3, AU or AAX plugin builds.
- Cloud accounts, user authentication or a hosted preset database.
- Collaboration, online sharing or subscription features.
- A full DAW, sequencer or multitrack arrangement system.
- Claiming Serum-level DSP parity before it is implemented and measured.

## 2. Delivery strategy

Build in independently verifiable blocks. Each block must:
- have a defined scope and acceptance criteria;
- avoid unrelated refactors;
- pass type-checking and production build checks;
- include relevant unit or browser tests;
- be manually verified where audio interaction is involved;
- be committed before dependent work begins.

### Milestones

| Stage | Scope | Exit condition |
|---|---|---|
| 0 | Requirements and architecture | This specification and workflow are committed |
| 1 | Vite/React/TypeScript foundation and UI shell | App runs, builds and has reusable controls |
| 2 | Audio context and master output | User gesture starts audio and a test tone is audible |
| 3 | Keyboard and note events | Mouse/computer keyboard triggers and releases notes |
| 4 | Oscillator sources | Waveforms and multiple sources are audible and independently controlled |
| 5 | Voice manager and amp envelope | Polyphony, note release and voice cleanup work |
| 6 | Filter engine | Filter modes and parameters audibly affect voices |
| 7 | Wavetable engine/editor | Frames can be selected, morphed, imported and played |
| 8 | LFO and modulation | Modulation routes change real audio parameters |
| 9 | Effects rack | Effects process audio and can be reordered/bypassed |
| 10 | Presets | Complete state can be saved, loaded, imported and exported |
| 11 | MIDI and WAV export | MIDI input and valid WAV files work where browser support permits |
| 12 | Optimization and release | Performance, compatibility and production checks pass |

## 3. Proposed technology

Use a browser-native audio foundation and keep third-party audio dependencies limited.

| Area | Initial choice | Notes |
|---|---|---|
| UI | React + TypeScript | Component-based instrument interface |
| Build | Vite | Fast development and production bundling |
| Styling | Tailwind CSS | Consistent responsive controls |
| Audio | Web Audio API | Own the audio graph and parameter scheduling |
| Custom DSP | AudioWorklet | Use for processing that needs custom real-time code |
| State | Zustand | UI/application state; not the audio clock |
| Persistence | IndexedDB | Local preset library |
| Tests | Vitest + Testing Library | Unit and component tests |
| Browser tests | Playwright | Critical user flows and smoke tests |

Do not add Tone.js by default. Evaluate it only if a specific scheduling or utility need is identified; the core engine should remain explicit and independently testable.

## 4. System architecture

Three main layers:

1. **Presentation layer** — React components, knobs, sliders, keyboard, meters and displays.
2. **Application layer** — typed parameter state, preset operations, user actions and modulation assignments.
3. **Audio layer** — AudioContext lifecycle, voices, oscillators, envelopes, filters, effects and output routing.

The UI must not create or destroy audio nodes on every React render. UI actions call typed engine methods; engine parameter changes are scheduled using Web Audio AudioParams or messages to AudioWorklet processors.


### Current audio foundation

The `AudioEngine` lives in `src/audio/AudioEngine.ts`, separate from React. It creates an AudioContext only after the user activates Power On, routes through a master GainNode and a conservative DynamicsCompressorNode safety stage, supports smoothed master gain and mute, and provides a short 440 Hz test tone. Oscillators A and B use native Web Audio oscillators with independent waveform, level and semitone tuning controls. B is disabled by default and can be layered into the same per-voice amplitude envelope and filter. Oscillator A supports 1/3/5/7-note unison stacks per logical note, with symmetric detuning up to 50 cents, per-layer stereo panning and 1/√N gain compensation; unison layers share their parent note's envelope/filter/voice allocation and are cleaned up together. Voice-count changes affect newly triggered notes, while detune and stereo width are smoothed on active layers. A dedicated sine sub oscillator tracks each note exactly one octave below Oscillator A, with independent level and enable controls; it is disabled by default and feeds the same envelope and filter. A mono white-noise buffer is generated lazily per AudioContext and reused by looping per-voice buffer sources, each with independent gain controlled by a shared noise level/enable setting; noise is disabled by default and enters the same amp envelope and filter. Both sources support polyphonic note-on/note-off, per-voice ADSR gain automation, live waveform/level/tuning changes, a strict eight-voice allocation ceiling that prefers stealing the oldest releasing voice and otherwise the oldest held voice, with a short fade on stolen voices and centralized idempotent node cleanup. Each voice sums A, B, sub and noise through a dedicated source-mix gain stage. An RMS-style compensation factor reduces the combined source gain when multiple layers are enabled, while avoiding automatic boost; the compensation is smoothed on active voices. The master output then passes through a DynamicsCompressorNode safety stage (−3 dB threshold, hard knee, 20:1 ratio, fast attack), which helps control peaks but is not a brickwall limiter. Each voice now routes through its own native BiquadFilterNode with low-pass, high-pass and band-pass modes; cutoff and resonance changes are smoothed across active voices. A dedicated per-voice filter ADSR modulates cutoff by a bipolar semitone amount, with each voice snapshotting its envelope settings at note-on and returning to base cutoff during release. React exposes a 36-note, three-octave touch/pointer keyboard with octave shifting, computer-keyboard input, oscillator controls, ADSR and live filter controls.

### Proposed audio signal flow

```text
Oscillator A ----\
Oscillator B -----+--> Voice Mix --> Amp Envelope --> Filter --> Voice Output
Sub Oscillator ---+                                           |
Noise ------------/                                           |
                                                               v
                                                   Effects Chain (later stage)
                                                               |
                                                               v
                                                   Master Gain
                                                               |
                                                               v
                                                  Safety Compressor
                                                               |
                                                               v
                                                   AudioContext Destination
```

The exact voice/effects routing may evolve after the first working prototype. Avoid adding a limiter that creates latency or unexpected gain behaviour without testing it.

## 5. Initial MVP scope

### Included

- AudioContext initialization after an explicit user gesture.
- Master volume and mute.
- Eight-voice polyphony target.
- Virtual keyboard spanning at least three octaves.
- Computer keyboard note input.
- Two independently configurable oscillators with sine, square, sawtooth and triangle waveforms.
- Sub oscillator and noise source.
- Amp ADSR.
- Per-voice low-pass, high-pass and band-pass filter modes with cutoff and resonance.
- A small set of factory patches.
- Local preset save/load after the core instrument is stable.

### Deferred until later stages

- Custom wavetable import/editor and frame morphing.
- Unison and advanced oscillator modes.
- Filter drive and advanced filter algorithms beyond native BiquadFilterNode modes.
- Four LFOs and a modulation matrix.
- Full effects rack.
- MIDI device selection and controller mapping.
- WAV recording/export.

## 6. Parameter and state principles

- All parameters have explicit TypeScript types, units, ranges and defaults.
- Store normalized UI values only when the mapping is clear; convert to physical units at the audio-engine boundary.
- Audio engine is the source of truth for active audio nodes and voice lifecycle.
- Application state is the source of truth for serializable user settings and presets.
- Never serialize AudioNode, AudioContext, functions, DOM objects or runtime voice instances.
- Preset schema must include a version and be validated before loading.
- Parameter updates must be clamped and reject NaN/Infinity.
- Avoid abrupt gain/frequency changes; use AudioParam automation with short ramps where appropriate.

## 7. Audio engineering requirements

- AudioContext is created/resumed only after user interaction to respect browser autoplay policies.
- Note-on and note-off must be idempotent and safe under rapid input.
- Voice release must not leave stuck notes or orphaned nodes.
- Voice stealing policy must be deterministic.
- Polyphony and unison must have documented CPU limits.
- Use AudioWorklet for custom DSP that cannot be safely or efficiently implemented with native nodes.
- Never perform heavy UI work on the audio rendering thread.
- Test at common sample rates and on actual target browsers.
- Avoid claiming anti-aliasing or band-limited wavetable playback until implemented and tested.

## 8. Browser and platform strategy

Desktop Chrome/Edge are the initial primary targets. Firefox and Safari are compatibility targets to test progressively. MIDI availability and audio features vary by browser and secure-context requirements; feature-detect them and provide graceful fallbacks.

Mobile browser support is a secondary goal. Touch interaction and audio activation must be tested on real devices before declaring mobile support.

## 9. Quality gates

Every implementation block must pass applicable checks:

1. TypeScript type-check.
2. Lint.
3. Unit/component tests.
4. Production build.
5. Browser smoke test for changed user flows.
6. Manual audio verification for audio changes.
7. Regression check of previously completed modules.
8. Documentation update.
9. Git commit with a descriptive message.

A block is not complete merely because its UI exists.

## 10. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Browser autoplay restrictions | Explicit Start Audio/user gesture and clear status |
| Audio glitches from UI rendering | Keep audio graph independent of React render lifecycle |
| Stuck notes | Central note tracking, release-all handling and tests |
| CPU spikes from polyphony/unison | Establish budgets and benchmark incrementally |
| Browser API differences | Feature detection and graceful fallback |
| Preset schema changes | Versioned schema and migrations |
| Mobile performance | Desktop-first scope; test touch and CPU separately |
| Overbuilding before sound works | Require audible acceptance test at each audio milestone |

## 11. Open decisions

These decisions should be resolved only when the relevant stage begins:
- Exact visual design tokens and layout dimensions.
- Final oscillator phase and retrigger behaviour.
- The current voice-stealing policy is deterministic: oldest releasing voice first, otherwise oldest held voice; the allocation ceiling is eight voices.
- Wavetable frame/sample format.
- Filter algorithms beyond the initial native filter.
- Effects ordering and send/insert architecture.
- WAV recording strategy and offline rendering constraints.
- Whether a later desktop wrapper or native plugin is worth pursuing.

## 12. Current status

Stage 0 documentation and Stage 1 UI foundation are committed. Stage 2.1 adds the Web Audio lifecycle and master output; Stage 2.2 adds the first playable oscillator; Stage 2.3 adds per-voice ADSR and bounded polyphony; Stage 2.4 expands and hardens keyboard input; Stage 2.5 adds per-voice native filters with live smoothed parameters; Stage 2.6 adds filter ADSR; Stage 2.7 adds Oscillator B; Stage 2.8 adds a dedicated octave-down sine sub oscillator; Stage 2.9 adds a per-voice looped white-noise source; Stage 2.10 adds smoothed source-mix compensation and a master safety compressor; Stage 2.11 makes sources independently playable; Stage 2.12 hardens voice allocation and cleanup; Stage 2.13 adds independent coarse/fine oscillator tuning and global pitch bend; Stage 2.14 adds bounded Oscillator A unison, detune, stereo spread and gain compensation. Real-browser audible and stress verification remain pending.
