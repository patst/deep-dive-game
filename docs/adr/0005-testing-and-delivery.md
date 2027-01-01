# ADR-0005: Testing, CI and GitHub Pages with PR previews

- **Status:** Accepted (owner, 2027-01-01)
- **Date:** 2027-01-01

## Context
Agents make most changes, so each one must be checked automatically, and the owner wants to play every PR on a phone. The owner's other games already solve this.

## Options considered
1. **Pages from the `gh-pages` branch with previews in subfolders** (as in round-based-game and first-person-tactics) — free, previews per PR.
2. **Pages with source "GitHub Actions"** — no generated branch, but only one site, so no previews.
3. **Cloudflare Pages or Netlify** — separate origins, but another account with access to the repository.

## Decision
Option 1, with Vitest and Playwright. Differences from the other games:
- CI runs on PRs and on `main` only, not twice per PR push.
- One concurrency group per PR. A group shared by all deployments keeps only one waiting run, so previews could be dropped.
- The build uses relative paths, so it needs no base path setting.
- No release zips and no previews for forks until they are needed.

## Consequences
- The repository must stay public for free Pages.
- All games and previews share the origin `patst.github.io`; storage keys must contain the game and the PR number (ADR-0007).
