# AGENTS.md

Instructions for AI coding agents working in this repository. Humans: see [README.md](README.md).
Keep this file short; link to the docs instead of copying them.

## What this project is

A submarine action game in the browser, on phones and desktops. Levels scroll sideways, down or up
and can change direction. Coins buy upgrades; bosses give skill points.
Stack: TypeScript, Vite, three.js, Vitest, Playwright (ADR-0002, ADR-0005).

## Where things live

| Topic                                   | Location                                                       |
| --------------------------------------- | -------------------------------------------------------------- |
| Game design (source of truth for rules) | [docs/design/game-design.md](docs/design/game-design.md)       |
| Open design questions                   | [docs/design/open-questions.md](docs/design/open-questions.md) |
| Milestones                              | [docs/milestones.md](docs/milestones.md)                       |
| Architecture and source map             | [docs/architecture.md](docs/architecture.md)                   |
| Architecture Decision Records           | [docs/adr/](docs/adr/)                                         |
| Run, test, deploy                       | [docs/development.md](docs/development.md)                     |

## Rules that are not obvious from the code

1. **The core stays pure.** `src/core/` imports nothing from three.js, the DOM or other layers, and uses no timers, `Math.random` or `Date.now`. It advances only through `stepSim(sim, input)`. ESLint enforces the imports.
2. **The core changes its state in place** (ADR-0003). Keep the state plain data (no classes, `Map` or `Set`), and set `px`/`py` before moving something.
3. **The renderer only reads state** and interpolates between ticks.
4. **Scroll direction is data.** Never assume "right is forward"; use `camera.heading` (ADR-0004).
5. **Same play area for everyone:** 32 × 18 units. What lies outside it is decoration only and must not affect the player.
6. **Design before code.** A gameplay change goes into the game design first (skill: `update-game-design`). Tunable numbers live in `src/core/balance.ts`.
7. **A decision that is hard to reverse gets an ADR** (skill: `new-adr`). Supersede accepted ADRs; don't edit them.
8. **Touch is first class.** Everything works with touch alone. Touch targets are at least 44 px.
9. **Language:** code, docs, commits and PRs in English. Every text the player sees is German and lives in `src/content/de.ts`.
10. **`window.__dive` is read-only.** Tests drive the game through real input.
11. **No network calls at runtime, no tracking.** Only assets with a licence that allows redistribution (CC0 first); record source and licence next to the asset.

## Workflow

- Undecided design question: don't guess. Add it to `docs/design/open-questions.md` and ask the owner.
- Change the docs in the same commit as the code they describe.
- Check visual changes in a real browser (skill: `verify-in-browser`).
- Before you finish, `npm run check` must pass.
