# ADR-0004: Camera rail with changing direction and a fixed 16:9 play area

- **Status:** Accepted (owner, 2027-01-01)
- **Date:** 2027-01-01

## Context
Levels scroll sideways or vertically and can switch. Phones and desktops have very different screen shapes.

## Options considered
1. **Separate horizontal and vertical modes** — two sets of rules, hard cuts between them.
2. **Rotate the camera** so that forward is always right — one rule set, but vertical parts look the same as horizontal ones and turning the picture is disorienting.
3. **One plane, the camera follows a rail and never rotates** — only the heading changes; controls stay the same.

## Decision
Option 3. A rail is a list of straight stretches joined by quarter circles. The play area is 32 × 18 units and always fully visible; other screen shapes see more scenery. Landscape only.

## Consequences
- Everything that depends on "forward" uses the heading.
- Level events (from M1) are placed by distance along the rail, not by time.
- Vertical stretches show less of what is ahead (18 instead of 32 units), so enemies there need more notice.
