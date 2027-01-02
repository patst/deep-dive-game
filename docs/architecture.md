# Architecture

```
src/
  core/      pure rules: rail, simulation, levels, stats, upgrades, unlocking, seeded RNG, balance numbers
  render/    three.js view: submarine, bullets, scenery; reads state only
  audio/     sound effects and music, computed in code
  app/       input, saving, offline play, debug API, frame statistics
  ui/        HUD in the DOM, styles; menus/ holds the React menus (map, shop, dialogs)
  content/   German texts
  main.ts    boot and game loop
e2e/         Playwright tests (desktop and landscape phone)
```

## Game loop (`src/main.ts`)

1. Browser events go into `InputCollector`.
2. Each frame adds the elapsed time (at most 0.25 s) to an accumulator and runs `stepSim(sim, input.take())` once per 1/60 s.
3. `WorldView.render(state, alpha, dt)` draws, interpolating between the last two ticks (`px` → `x`).
4. `Hud.update(…)` writes changed texts to the DOM.

## Coordinates

One flat plane, x to the right and y up; z is only depth for the eye. The rail gives the camera
position and heading for a travelled distance. The boat is stored relative to the camera. Bullets
have world positions but move relative to the camera, so their speed on screen doesn't depend on the
scroll direction.

## Levels (`src/core/level.ts`)

Enemies, rocks and coin trails are placed by distance along the rail and by their offset to the left
of the direction of travel. `level.test.ts` checks every level: no enemy appears around a turn, no
coin lies inside rock, a test bot (`core/testing/bot.ts`) can win it with the upgrades expected by then, and doing
nothing loses it. Add new levels to that test.

## Events and effects

`stepSim` lists what happened in `state.events`, valid until the next tick. The renderer turns them
into effects and `src/audio/` into sounds; they never influence the rules.

## Sound (`src/audio/`, ADR-0008)

- `effects.ts` holds the recipe of every effect, `music.ts` the chords of every theme. `sound.ts` maps
  events to effects and deals with the browser: nothing plays before the first tap.
- A new level gets its music in `LEVEL_THEMES`, a new boss its warnings in `WARNINGS`.

## Offline play (ADR-0009)

`scripts/offline.ts` writes `dist/sw.js` at the end of the build. There is no service worker in `npm run dev`.

## Saving (`src/app/save.ts`, ADR-0007)

`SaveStore` reads and writes the save. `RunBank` adds the coins of one run and may be called at any
time, because it adds each coin only once. `main.ts` calls it on win, loss, quitting and when the
page is hidden.

## Scenery and look (`src/render/`)

- `createRock` fills the surroundings of the space that the play area sweeps along the rail, and plants
  grow on it (`plants.ts`). A new level therefore gets fitting walls without extra work; give it its own
  colours in `moods.ts`. All of this is decoration. The rocks that hurt are level data and drawn by
  `createObstacles`.
- `oceanMaterial` is the standard material plus light patterns, lighter tops and swaying. Its shared
  values (`ocean`) are set once per frame.
- `water.ts` draws the background and the light rays, `bubbles.ts` and `shoals.ts` the life in it.
- Everything that repeats is instanced: one draw call per kind.

## Stats, upgrades and unlocking

- `stats.ts`: `computeStats(modifiers)` turns all modifiers into the boat's values (ADR-0006). A dive
  gets them once, at its start.
- `upgrades.ts`: the shop's offers and prices, and their modifiers.
- `progress.ts`: what is unlocked. To gate a new feature, add it to `FEATURES` with its conditions and
  add its explanation to `de.features`. A new kind of condition goes into `Condition` and `meets`.
- `app/tips.ts`: first-time hints during a dive.

## Menus (`src/ui/menus/`)

`main.ts` decides which screen is open and calls the function from `createMenus` with the screen and
the progress. The React components keep no state of their own, and React does no work during a dive.

## Bosses

- A level with `boss` ends in a fight: the camera stops at the end of the rail and `sim.ts` creates
  the boss. The last stretch must go to the right; `level.test.ts` checks that.
- `boss.ts` only moves the boss and decides when an attack starts. `sim.ts` carries the attack out.
- `bossView.ts` draws it. To add a boss: its numbers in `BALANCE.bosses`, its name in `de.bosses`, and
  its own attacks and model. Until there is a second one, both exist for the anglerfish only.
- `recordVictory` in `progress.ts` is the only place that gives rewards. `skillPoints` calculates the
  points from the defeated bosses (ADR-0007).
- For testing, `?start=9999` begins right at the boss, e.g. with `&health=30`.

## Skills

- Numbers in `BALANCE.skills`, effects in `updateSkills` in `sim.ts`, texts in `de.skill`, icons in
  `ui/skillIcons.ts`, visible effects in `render/skillEffects.ts`.
- A dive gets the bought skills at its start, like the stats. `TickInput.skill` uses one; the HUD button
  and the keys both go through `InputCollector.useSkill`.
- Free points are always calculated: `skillPoints` minus the cost of `Progress.skills` (ADR-0007). Loading
  a save drops skills that the points don't pay for.
