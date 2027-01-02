# Game design

Source of truth for the rules. Tags: `[Decided]` by the owner, `[Proposed]`, `[Open]`.

## 1. Idea

You steer a submarine through reefs, trenches and caves, shoot what attacks you, collect coins and
upgrade your boat between dives. `[Decided]`

### 1.1 Pillars

- **One thumb is enough:** the boat fires by itself; you steer and trigger skills.
- **The direction changes:** levels go sideways, down and up, sometimes within one level.
- **Every dive counts:** collected coins are kept even when you lose.

## 2. Audience and language

Ages 8 and up. Texts in German. `[Decided]`

## 3. Diving

### 3.1 Play area `[Decided]`

Landscape only. Every device shows the same 16:9 area (32 × 18 units) in full; other screen shapes
see more scenery around it. In portrait, phones pause and ask the player to turn the device.

### 3.2 Scrolling `[Decided]`

The camera follows a rail at a steady speed. It changes direction in a smooth quarter circle. The
camera never rotates; the boat and its torpedoes turn to the new direction. A hint announces each
turn. No new enemies appear during a turn.

### 3.3 Steering

- Touch or mouse: drag anywhere. The boat moves with the finger, not to it, so the thumb never
  covers it. `[Decided]` It moves 1.3 times as far as the finger. `[Proposed]`
- Keyboard: arrow keys or WASD. `[Decided]`
- The controls mean the same in every scroll direction. `[Decided]`

### 3.4 Progress bar

A bar at the top shows how much of the level is done and how much is left. `[Decided]` A small boat marks the
position; at the end waits a flag, or a skull if the level has a boss. During the boss fight its health takes
the place of the bar. `[Proposed]`

## 4. Combat

### 4.1 Torpedoes

The boat fires by itself in the direction of travel. `[Decided]` One torpedo every 0.25 s. `[Proposed]`

### 4.2 Health

Health starts at 3 and is shown as hearts. At zero the level is lost and starts again from the beginning; there are no
checkpoints. `[Decided]` After every loss of health the boat blinks and can't be hurt for 1.5 s.
`[Proposed]`

### 4.3 Bosses

Some levels end with a boss. `[Decided]` The camera slows down and stops, the boss swims in, and the
level is won by defeating it. A bar at the top shows its health. Losing restarts the whole
level (§4.2). `[Proposed]`

**Anglerfish**, at the end of level 3. `[Decided]` Its lure glows before every attack, in a colour of its
own. The attacks always come in this order. Numbers `[Proposed]`.

| Lure  | Attack                                                           | How to avoid it                      |
| ----- | ---------------------------------------------------------------- | ------------------------------------ |
| Pink  | A fan of 5 shots around the boat                                 | Slip through a gap                   |
| Green | Calls 3 piranhas; they drop no coins, so waiting doesn't pay off | Shoot or dodge them                  |
| Red   | Takes aim at the boat, holds still for 0.5 s, then dashes        | Move up or down when it stops aiming |

- It takes 150 damage; about 40 seconds with the upgrades expected by then, 10 with all of them (test bot).
- Touching it costs 1 health.
- From half health on it turns reddish, rests for a shorter time and shoots 7 shots.
- Reward: 1 skill point for the first victory, 60 coins for every later one.

### 4.4 Enemies

Three types for the first level. All of them swim ahead of the boat in any scroll direction.
`[Proposed]`

| Enemy                 | Behaviour                                                                               | Torpedoes | Touching costs | Coins |
| --------------------- | --------------------------------------------------------------------------------------- | --------- | -------------- | ----- |
| Piranha (`fish`)      | Comes in groups, swaying                                                                | 1         | 1              | 1     |
| Sea mine (`mine`)     | Stays where it is                                                                       | 3         | 2              | 2     |
| Pufferfish (`puffer`) | Stops ahead for 8 s, aims at the boat every 1.6 s, swells before each shot, then leaves | 6         | 1              | 5     |

- An enemy bullet costs 1 health.
- A rammed piranha or mine breaks but drops no coins.
- Enemies swim through rock; torpedoes and bullets are stopped by it.

A level can make all enemies tougher: in level 3 they need twice as many torpedoes. `[Proposed]`

### 4.5 Rock

Light brown rock costs 1 health when touched `[Decided]`. Blue-grey rock in the background and around
the play area is decoration. `[Proposed]`

## 5. Progression

- **Coins** are collected in levels and kept after a win, a loss or quitting. Levels can be replayed
  for the full amount; shop prices rise with each upgrade. `[Decided]`
  They lie in trails or are dropped by enemies, and close ones are drawn to the boat. `[Proposed]`
- **Upgrades:** attack power, attack speed, health. `[Decided]` See §5.1.
- **Skill points** come only from the first victory over each boss, so their total is limited.
  Later victories give coins. `[Decided]`
- **Skills** are bought with skill points, which can be reassigned for free between dives. `[Decided]`
  See §5.4.
- **Skill upgrades** (M6) and **gems in sockets** (M7) follow later. `[Decided]`

### 5.1 Upgrades

Each has 5 steps. Every further step costs 1.5 times as much. Numbers `[Proposed]`.

| Upgrade                  | Base      | Each step | First price |
| ------------------------ | --------- | --------- | ----------- |
| Panzerung (health)       | 3 hearts  | +1        | 60 coins    |
| Schnellfeuer (fire rate) | 4 shots/s | +15 %     | 60 coins    |
| Starke Torpedos (attack) | 1 damage  | +0.5      | 80 coins    |

### 5.2 Unlocking and explaining

New features appear step by step, so that each can be explained. `[Decided]` A feature has a list of
conditions, and any one of them is enough. Levels won unlock the basics; defeated bosses unlock
skills. `[Proposed]`

| What         | Unlocked by                                                 |
| ------------ | ----------------------------------------------------------- |
| Next level   | Winning the level before it                                 |
| Shop (Werft) | Winning level 1, or owning enough coins for a first upgrade |
| Attack power | Winning level 2, right before enemies get tougher           |
| Skills       | The first skill point, from the first boss                  |

- A dialog explains each new feature once, before the map or the next dive.
- During a dive, a short hint explains each enemy, boss and rock the first time it comes into view.
- The first dive with a skill on board explains how to use it.
- What has been explained stays unlocked.

### 5.3 Levels

| #   | Name            | Directions                    | New                                           |
| --- | --------------- | ----------------------------- | --------------------------------------------- |
| 1   | Riff und Graben | right, down, right            | Introduction; difficulty `[Decided]`          |
| 2   | Der Kamin       | right, down, right, up, right | The way up, more enemies at once              |
| 3   | Die Tiefsee     | down, left, down, right       | Tougher enemies, the way left, the first boss |

### 5.4 Skills

Three to begin with: `[Decided]`

| Skill                   | Effect                                                                                 | Recharge |
| ----------------------- | -------------------------------------------------------------------------------------- | -------- |
| Suchrakete (`seeker`)   | A rocket that hunts the boss or the strongest enemy in view; 12 times the attack power | 8 s      |
| Schutzschild (`shield`) | Nothing can hurt the boat for 4 s, and piranhas and mines break when rammed            | 18 s     |
| Sonarwelle (`sonar`)    | Clears all enemy shots and hits everything within 9 units; 4 times the attack power    | 12 s     |

- Each costs 1 skill point. All skills that the points pay for can be on board together. Numbers `[Proposed]`
- Used with a button at the right edge, also while another finger steers, or with the keys 1, 2 and 3
  in the order of the buttons. The space bar uses the first one. `[Proposed]`
- All are ready at the start of a dive. The ring around the button shows the recharging. `[Proposed]`
- Attack upgrades make the rocket and the sonar stronger as well. `[Proposed]`
- The rocket passes over rock, because it can't steer around it. An enemy in its way stops it. `[Proposed]`

## 6. Look

Stylised low-poly 3D, built in code; there are no image or model files. `[Proposed]`

- **Water** is lighter towards the surface and gets darker with depth. Near the surface there are light
  rays and moving light patterns on the rock; in the dark the boat switches on its headlight.
- **Each level has its own colours:** turquoise reef, green chimney, indigo deep sea with plants that shine.
- **Seaweed, corals and shoals** in the distance are decoration, never an obstacle.
- **What matters must stay readable:** rock that hurts is light brown in every level, and pink is for enemy
  shots only.

## 7. Sound

All sound is computed in code; there are no recordings. `[Proposed]`

- **Effects** for shots, hits, explosions, coins, damage, skills, buying, winning and losing. Coins collected
  quickly one after another sound higher and higher.
- **The boss's three warnings** sound different, so that they can be told apart by ear (§4.3).
- **Music:** calm chords with single high notes, different for each level; drums join in for the boss.
- **On and off** with one button on the map and in the pause menu, or the M key. The choice is saved.
- Browsers allow sound only after the first tap. It stops while the game is in the background.

## 8. Decision log

| Date       | Decision                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| 2027-01-01 | Submarine as the vehicle; all recommended answers Q1–Q8 accepted (open-questions.md)                  |
| 2027-01-01 | Health starts at 3 instead of 10: level 1 was too easy to lose; its enemies stay as they are          |
| 2027-01-01 | New features are unlocked by progression and explained                                                |
| 2027-01-01 | The first boss is an anglerfish at the end of level 3                                                 |
| 2027-01-01 | The first three skills: homing rocket, shield, sonar. Torpedo upgrade and first boss stay as they are |
| 2027-01-02 | A progress bar shows how much of the level is done and what is left                                   |
