# ADR-0002: three.js, TypeScript and Vite; React only for menus

- **Status:** Accepted (owner, 2027-01-01)
- **Date:** 2027-01-01

## Context
The owner asked for a browser game with three.js. It must run well on phones. Later milestones add a shop, a skill tree and sockets, which are stateful menus.

## Options considered
1. **three.js + plain DOM everywhere** — smallest, but menus with much state get laborious.
2. **three.js + React for menus, direct DOM for the in-game HUD** — React handles the menus and never runs in the game loop.
3. **Phaser or Babylon.js** — more built in, but not what the owner asked for and new tooling.

## Decision
Option 2. WebGL 2 renderer. React is added with the first real menu (M2), not before.

## Consequences
- We write input, collision and the game loop ourselves.
- The HUD must write only changed values to the DOM.
