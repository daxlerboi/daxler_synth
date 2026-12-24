# Development Workflow

## The block cycle

For every block:

1. **Plan** — define scope, dependencies, files and acceptance criteria.
2. **Inspect** — read the current implementation and identify existing conventions.
3. **Implement** — change only what the block requires.
4. **Test** — run type-check, lint, tests and production build as applicable.
5. **Verify** — manually verify the user-visible behaviour; for audio work, listen to the actual output.
6. **Integrate** — check that completed modules still work together.
7. **Commit** — create a small, descriptive Git commit.
8. **Document** — update this repository's docs and mark the block complete.

## Required engineering rules

- Do not replace existing files without inspecting them first.
- Do not implement fake controls or placeholder audio behaviour as completed features.
- Keep React components separate from audio engine implementation.
- Keep audio runtime objects out of serializable application state.
- Define typed parameters with explicit units, defaults and valid ranges.
- Clamp and validate external/user-provided values.
- Handle AudioContext suspension, initialization errors and cleanup.
- Avoid unnecessary dependencies.
- Do not silently change the public preset schema.
- Do not start a dependent block while its prerequisite acceptance criteria are failing.

## Commit convention

Use concise conventional-style messages, for example:
- `chore: initialize Vite React TypeScript app`
- `feat(audio): add audio context lifecycle`
- `feat(keyboard): implement note on and note off`
- `test(voice): cover release and voice stealing`
- `docs: record oscillator block verification`

## Block completion record

For each completed block, record:
- Block ID and title.
- Files changed.
- Behaviour implemented.
- Commands/tests run and their results.
- Manual verification performed.
- Known limitations.
- Commit SHA.

## Definition of done

A block is done only when its acceptance criteria pass, relevant tests pass, the application still builds, manual checks are complete where required, and the changes are committed.
