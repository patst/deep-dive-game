# Architecture

```
src/
  core/      pure rules: rail, simulation, level data, seeded RNG, balance numbers
  render/    three.js view: submarine, bullets, scenery; reads state only
  app/       input, debug API, frame statistics
  ui/        HUD in the DOM, styles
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

## Scenery

`createRock` fills the surroundings of the space that the play area sweeps along the rail. A new
level therefore gets fitting walls without extra work. Rocks are decoration; obstacles that hurt
come as level data in M1.

## Planned structure

- Stats with modifiers for upgrades, skills and gems: ADR-0006 (M2).
- Save data and the two currencies: ADR-0007 (M1, M3).
