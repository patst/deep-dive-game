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

## 4. Combat

### 4.1 Torpedoes

The boat fires by itself in the direction of travel. `[Decided]` One torpedo every 0.25 s. `[Proposed]`

### 4.2 Health (M1) `[Decided]`

Health starts at 10. At zero the level is lost and starts again from the beginning; there are no
checkpoints. Touching rock costs 1 health, followed by a short time of invulnerability.

### 4.3 Bosses (M3) `[Decided]`

Some levels end with a boss.

## 5. Progression

- **Coins** are collected in levels and kept after a win, a loss or quitting. Levels can be replayed
  for the full amount; shop prices rise with each upgrade. `[Decided]`
- **Upgrades** (M2): attack power, attack speed, health. `[Decided]`
- **Skill points** come only from the first victory over each boss, so their total is limited.
  Later victories give coins. `[Decided]`
- **Skills** (M4) are bought with skill points, which can be reassigned for free. `[Decided]`
  First ideas: homing torpedo, shield, sonar pulse. `[Proposed]`
- **Skill upgrades** (M6) and **gems in sockets** (M7) follow later. `[Decided]`

## 6. Look

Stylised low-poly 3D, built in code for now. Water gets darker with depth. `[Proposed]`

## 7. Sound

`[Open]`, planned for M5.

## 8. Decision log

| Date       | Decision                                                                             |
| ---------- | ------------------------------------------------------------------------------------ |
| 2027-01-01 | Submarine as the vehicle; all recommended answers Q1–Q8 accepted (open-questions.md) |
