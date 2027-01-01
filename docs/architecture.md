# Architecture

```
src/
  core/      pure rules: rail, simulation, level data, seeded RNG, balance numbers
  render/    three.js view: submarine, bullets, scenery; reads state only
  app/       input, saving, debug API, frame statistics
  ui/        HUD and dialogs in the DOM, styles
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
coin lies inside rock, a test bot (`core/testing/bot.ts`) can win it without upgrades, and doing
nothing loses it. Add new levels to that test.

## Events and effects

`stepSim` lists what happened in `state.events`, valid until the next tick. The renderer turns them
into effects; they never influence the rules.

## Saving (`src/app/save.ts`, ADR-0007)

`SaveStore` reads and writes the save. `RunBank` adds the coins of one run and may be called at any
time, because it adds each coin only once. `main.ts` calls it on win, loss, quitting and when the
page is hidden.

## Scenery

`createRock` fills the surroundings of the space that the play area sweeps along the rail. A new
level therefore gets fitting walls without extra work. These rocks are decoration. The ones that hurt
are level data and drawn by `createObstacles`.

## Planned structure

- Stats with modifiers for upgrades, skills and gems: ADR-0006 (M2).
- Skill points from defeated bosses: ADR-0007 (M3).
