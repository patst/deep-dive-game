# ADR-0007: Versioned local saves; skill points are derived from defeated bosses

- **Status:** Accepted (owner, 2027-01-01); implemented from M1
- **Date:** 2027-01-01

## Context
Coins must survive a loss, quitting and a closed tab. Skill points must be limited to the first victory over each boss. There is no backend.

## Options considered
1. **`localStorage`** — small, synchronous, so it still works while the page closes.
2. **IndexedDB** — for large data; asynchronous, so a write during closing can be lost.

For skill points: a stored counter (can drift or be granted twice), or a calculation from the defeated bosses.

## Decision
- `localStorage` with one JSON document, a version number and migrations from the first version on.
- The key contains the game and, on previews, the PR number.
- Coins of a run are saved on win, loss, quit and when the page is hidden. Each run adds its coins only once.
- Saved are the defeated bosses and the bought skills. Available skill points = points of defeated bosses − cost of bought skills.

## Consequences
- Skill points can't be earned twice, and reassigning only clears the bought skills.
- Progress stays on one device. Players can edit their saves; that is acceptable in a single-player game.
