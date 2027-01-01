# ADR-0003: Deterministic fixed-tick core that changes its state in place

- **Status:** Accepted (owner, 2027-01-01)
- **Date:** 2027-01-01

## Context
Rules must be testable without a browser and must not depend on the frame rate. A level holds hundreds of bullets.

## Options considered
1. **Pure core, new state every tick** (as in first-person-tactics) — simple to reason about, but copies every bullet 60 times a second; garbage collection causes stutter on phones.
2. **Pure core, state changed in place** — same testability, little garbage. Callers must not keep old states.
3. **Logic inside three.js objects, or a physics engine** — hard to test, not reproducible.

## Decision
Option 2. `stepSim(sim, input)` advances 1/60 s. State is plain data with a seeded RNG. Moving things keep their previous position (`px`, `py`) for interpolation. Collision is simple geometry (circles, later boxes).

## Consequences
- Same level, seed and inputs give the same run, so a test bot can play levels (M1).
- To compare states, tests use `structuredClone`.
