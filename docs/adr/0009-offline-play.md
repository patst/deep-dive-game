# ADR-0009: Offline play with a small service worker of our own

- **Status:** Proposed
- **Date:** 2027-01-02
- **Deciders:** owner (with the M5 pull request)

## Context
The game should be installable and start without a connection. It is hosted on GitHub Pages next to other games of the same owner, and its PR previews lie in a folder below the real game. All of them share one origin and therefore one cache storage. A service worker also gets the requests of the folders below it.

## Options considered
1. **vite-plugin-pwa (Workbox)** — well tested; a large dependency, and the rules for the previews need configuration.
2. **Own plugin that writes a service worker** — about 90 lines that handle exactly this hosting; we maintain them.

## Decision
Option 2 (`scripts/offline.ts`). The build lists its files and a hash of their contents in `sw.js`, which stores them all. Pages come from the network first, and from the cache if that fails or takes longer than 4 seconds. Files come from the cache first, because their names change with their content.

## Consequences
- Players with a connection always get the newest version, without an update dialog.
- The worker ignores `pr-preview/` and only deletes caches with its own prefix and path. Each preview has its own worker.
- The icons keep their names, so a changed icon arrives with the next version of the cache.
