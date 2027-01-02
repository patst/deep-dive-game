/** Every tunable number of the rules (GDD sections in comments). Lengths are world units. */
export const BALANCE = {
  tickSeconds: 1 / 60,
  /** GDD §3.1: the play area every device sees in full (16:9). */
  view: { width: 32, height: 18 },
  /** GDD §3.2 */
  rail: {
    scrollSpeed: 6,
    turnRadius: 12,
    /** Before a boss the camera slows down over this distance, to this speed, and then stops. */
    slowDown: 8,
    minSpeed: 1,
  },
  /** GDD §3.3 */
  sub: {
    radius: 0.7,
    /** How close the centre of the boat may come to the edge of the play area. */
    edgeMargin: 1.5,
    /** Keyboard speed, relative to the camera. */
    keySpeed: 15,
    /** Top speed when following the finger, relative to the camera. */
    dragSpeed: 45,
    /** GDD §4.2 */
    invulnerableSeconds: 1.5,
  },
  /** GDD §5.1: the boat without upgrades. `attack` is damage per torpedo, `fireRate` shots per second. */
  baseStats: { attack: 1, fireRate: 4, health: 3 },
  /** GDD §4.1 */
  torpedo: { speed: 26, radius: 0.25, muzzle: 1.6 },
  /** GDD §4.4. `contact` is the health lost when touching it, `coins` what it drops. */
  enemies: {
    fish: { health: 1, radius: 0.7, contact: 1, coins: 1, speed: 7, sway: 1.4, swayRate: 2.2 },
    mine: { health: 3, radius: 0.9, contact: 2, coins: 2 },
    puffer: {
      health: 6,
      radius: 1.1,
      contact: 1,
      coins: 5,
      speed: 8,
      /** Waits at this share of the way from the centre to the edge ahead. */
      holdAt: 0.7,
      holdSeconds: 8,
      shotInterval: 1.6,
    },
  },
  /** GDD §5.4. `power` multiplies the attack power, `cooldown` is the time to recharge in seconds. */
  skills: {
    seeker: { cost: 1, cooldown: 8, power: 12, speed: 18, turnRate: 14, radius: 0.5 },
    shield: { cost: 1, cooldown: 18, seconds: 4 },
    sonar: { cost: 1, cooldown: 12, power: 4, radius: 9 },
  },
  /** GDD §4.3. Positions are relative to the camera; `reach` is how far it swims up and down. */
  bosses: {
    anglerfish: {
      health: 150,
      radius: 2.4,
      contact: 1,
      /** Reward for the first victory, and for every later one. */
      skillPoints: 1,
      coins: 60,
      home: 10,
      reach: 6,
      arriveSpeed: 6,
      swimSpeed: 7,
      swayRate: 0.8,
      restSeconds: 1.6,
      angryRestSeconds: 0.9,
      windupSeconds: 1.1,
      fan: { bullets: 5, angryBullets: 7, gap: 0.26 },
      /** Offsets across the play area of the piranhas it calls. */
      call: [6, 0, -6],
      dash: { lockSeconds: 0.55, speed: 26, turnAt: -11, returnSpeed: 12 },
    },
  },
  /**
   * Enemies appear this far outside the play area, so they don't pop up on wide screens, and
   * disappear a little further out.
   */
  spawnMargin: 6,
  despawnMargin: 8,
  enemyBullet: { speed: 9, radius: 0.3, damage: 1 },
  /** GDD §4.5 */
  rockDamage: 1,
  /** GDD §5 */
  coin: { pickUp: 1.3, magnet: 3.2, magnetSpeed: 20 },
  /** Test load of harmless bullets, not part of the game (`?bullets=N`). */
  testBullets: { minSpeed: 3, maxSpeed: 9, radius: 0.3, max: 2000 },
} as const;
