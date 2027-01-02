# ADR-0008: All sound is computed in code

- **Status:** Proposed
- **Date:** 2027-01-02
- **Deciders:** owner (with the M5 pull request)

## Context
The game needs effects and music, works offline, and may only contain assets that can be redistributed. Phones should not lose frames because of sound.

## Options considered
1. **Recordings (CC0)** — natural sound; finding a matching set, recording sources, and megabytes of download for music.
2. **Computed in code with the Web Audio API** — no licences and no download; sounds synthetic, and every sound has to be designed by numbers.
3. **A library such as Tone.js** — comfortable, but large for about 20 sounds.

## Decision
Option 2, without a library. Effects are short recipes of layers, computed into buffers once (`effects.ts`, a pure function with unit tests). Music is a few oscillators, scheduled bar by bar (`music.ts`).

## Consequences
- Sounds can be changed like any other code, and nothing has to be loaded.
- The simulation only reports events; `src/audio/` decides what they sound like.
- Recordings can still replace single effects later: `Sound` only needs a buffer per name.
