# Development Progress

## Stage 0 — Requirements and architecture

**Status:** Documentation baseline committed.

- [x] Define product goals and non-goals.
- [x] Define the initial technology choices.
- [x] Define UI/application/audio separation.
- [x] Define staged delivery roadmap.
- [x] Define block-based verification workflow.

## Stage 1 — Project foundation and UI shell

**Status:** In progress.

### Block 1.1 — Application scaffold

**Status:** Files committed; build not yet independently verified.

- [x] Vite + React + TypeScript project configuration.
- [x] HTML entry point and React bootstrap.
- [x] Initial responsive application shell.
- [x] Git ignore rules.
- [x] GitHub Actions build workflow added.
- [ ] Confirm a successful CI build.

### Block 1.2 — Reusable UI primitives

**Status:** Initial implementation committed; manual browser verification pending.

- [x] Rotary knob with pointer drag and keyboard controls.
- [x] Parameter slider.
- [x] Accessible toggle switch.
- [x] Select/dropdown control.
- [x] Waveform preview display.
- [x] Integrate controls into a prototype oscillator/filter workspace.
- [x] Add responsive styling.
- [ ] Run production build and type-check.
- [ ] Verify controls in a real browser, including touch interaction.
- [ ] Confirm keyboard accessibility and visual states.

### Next block — 1.3: Workspace layout and navigation

- [ ] Define the persistent synth header and preset strip.
- [ ] Create module navigation/tabs.
- [ ] Establish the main instrument grid.
- [ ] Add responsive panel behaviour.
- [ ] Keep all modules clearly marked as prototypes until connected to audio.

## Verification log

No successful CI run or local production build has been observed yet. Do not treat build or browser verification as complete until evidence is recorded here.
