# Development, testing and deployment

Needs Node.js 22+. For e2e tests: `npx playwright install chromium`, or set `PW_CHROMIUM_PATH` to an
existing Chromium.

| Command              | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | Dev server; open its network URL on a phone to test |
| `npm test`           | Unit tests (Vitest, next to the code)               |
| `npm run e2e`        | Builds, serves and tests the game in Chromium       |
| `npm run check`      | Everything CI runs                                  |
| `npm run format`     | Prettier                                            |
| `npm run screenshot` | Screenshots of a running `npm run preview`          |

## URL parameters

| Parameter     | Effect                                                                   |
| ------------- | ------------------------------------------------------------------------ |
| `seed=N`      | Fixed seed for everything random (otherwise a new one per dive)          |
| `start=N`     | Start N units along the rail (the first turn is at 150), first dive only |
| `bullets=N`   | Keep N harmless test bullets in play, show the frame rate                |
| `health=N`    | Start with N health                                                      |
| `quality=low` | Half resolution, no anti-aliasing (used by e2e tests)                    |

## Tests

- Every rule in `core/` has unit tests, including a determinism test.
- E2E tests cover flows the player sees, on desktop and on a landscape phone with touch. They use
  real input and read the state through `window.__dive.getState()`.
- Headless Chromium renders in software: judge performance only on a real device.

## CI and deployment (ADR-0005)

| Workflow         | Trigger                | Result                                                        |
| ---------------- | ---------------------- | ------------------------------------------------------------- |
| `ci.yml`         | PRs, push to `main`    | Lint, format, types, unit tests, build, e2e                   |
| `pages.yml`      | Push to `main`         | https://patst.github.io/deep-dive-game/                       |
| `pr-preview.yml` | PRs of this repository | `…/pr-preview/pr-NUMBER/`, linked on the PR, removed on close |

**Set up once:**

1. Settings → Pages → Source "Deploy from a branch", branch `gh-pages`, folder `/ (root)`. The branch
   exists after the first preview or deployment.
2. Only if a deploy job fails with a 403: Settings → Actions → General → Workflow permissions →
   "Read and write permissions".

Never edit `gh-pages` by hand.
