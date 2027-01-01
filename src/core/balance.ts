/** Every tunable number of the rules (GDD sections in comments). Lengths are world units. */
export const BALANCE = {
  tickSeconds: 1 / 60,
  /** GDD §3.1: the play area every device sees in full (16:9). */
  view: { width: 32, height: 18 },
  /** GDD §3.2 */
  rail: { scrollSpeed: 6, turnRadius: 12 },
  /** GDD §3.3 */
  sub: {
    radius: 0.7,
    /** How close the centre of the boat may come to the edge of the play area. */
    edgeMargin: 1.5,
    /** Keyboard speed, relative to the camera. */
    keySpeed: 15,
    /** Top speed when following the finger, relative to the camera. */
    dragSpeed: 45,
  },
  /** GDD §4.1 */
  torpedo: { interval: 0.25, speed: 26, radius: 0.25, muzzle: 1.6 },
  /** Test load of harmless bullets, not part of the game (`?bullets=N`). */
  testBullets: { minSpeed: 3, maxSpeed: 9, radius: 0.3, max: 2000 },
} as const;
