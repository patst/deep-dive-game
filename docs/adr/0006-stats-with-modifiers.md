# ADR-0006: Stats are a base value plus a list of modifiers

- **Status:** Accepted (owner, 2027-01-01); implemented from M2
- **Date:** 2027-01-01

## Context
Upgrades (M2), skills (M4), skill upgrades (M6) and gems (M7) all change the same numbers, such as attack power.

## Options considered
1. **Each feature changes the numbers directly** — quick, but the result depends on the order, and removing a gem or reassigning a skill is error-prone.
2. **Base plus modifiers** — each source contributes `{ stat, add | multiply, value, source }`; the final value is always calculated anew.

## Decision
Option 2. Additions first, then multiplications. The simulation receives the final stats at the start of a run.

## Consequences
- New sources need no change to the combat rules.
- The shop can show the effect of an upgrade before it is bought.
