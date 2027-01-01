import * as THREE from 'three';
import { BALANCE, type LevelDef, type Sim, type SimEvent, type SimState } from '../core';
import { BossView } from './bossView';
import { Creatures } from './creatures';
import { Effects } from './effects';
import { Swarm } from './instances';
import { createObstacles, createRock, Plankton } from './scenery';
import { SkillEffects } from './skillEffects';
import { Submarine } from './submarine';

const FOV = 40;
const DISTANCE = BALANCE.view.height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const SHALLOW = new THREE.Color(0x1f7f95);
const DEEP = new THREE.Color(0x06202e);
/** Depth in metres at which the water is darkest. */
const DARK_AT = 140;

const lerp = THREE.MathUtils.lerp;

/** Draws the current level. Reads the simulation state only, interpolated between the last two ticks. */
export class WorldView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 1, 90);
  private readonly water = new THREE.Color();
  private readonly fog = new THREE.Fog(0, DISTANCE, DISTANCE + 34);
  private readonly sun = new THREE.HemisphereLight(0xd8fbff, 0x12323d, 2.6);
  private readonly submarine = new Submarine();
  private readonly plankton = new Plankton();
  private readonly creatures = new Creatures();
  private readonly boss = new BossView();
  private readonly effects = new Effects();
  private readonly skills = new SkillEffects();
  private readonly torpedoes: Swarm;
  private readonly seekers: Swarm;
  private readonly bullets: Swarm;
  private readonly coins: Swarm;
  private readonly matrix = new THREE.Matrix4();
  private scenery: THREE.Object3D[] = [];
  private level: LevelDef | null = null;
  private time = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    maxTestBullets: number,
    lowQuality: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQuality });
    this.renderer.setPixelRatio(lowQuality ? 0.5 : Math.min(window.devicePixelRatio, 2));
    this.scene.background = this.water;
    this.scene.fog = this.fog;
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(-4, 10, 12);

    const glow = (color: number) => new THREE.MeshBasicMaterial({ color, fog: false });
    const torpedo = new THREE.CapsuleGeometry(0.16, 0.6, 3, 8).rotateZ(Math.PI / 2);
    this.torpedoes = new Swarm(torpedo, glow(0xffe08a), 64);
    const rocket = new THREE.ConeGeometry(0.42, 1.5, 8).rotateZ(-Math.PI / 2);
    this.seekers = new Swarm(rocket, glow(0x8dff7a), 8);
    const ball = new THREE.IcosahedronGeometry(BALANCE.enemyBullet.radius, 1);
    this.bullets = new Swarm(ball, glow(0xff5fa2), maxTestBullets + 128);
    const coin = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14).rotateX(Math.PI / 2);
    const gold = new THREE.MeshLambertMaterial({ color: 0xffc832, emissive: 0x8a5a00 });
    this.coins = new Swarm(coin, gold, 160);

    this.scene.add(
      this.sun,
      key,
      this.submarine.object,
      this.plankton.object,
      this.creatures.object,
      this.boss.object,
      this.effects.object,
      this.skills.object,
      this.torpedoes.mesh,
      this.seekers.mesh,
      this.bullets.mesh,
      this.coins.mesh,
    );
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** Size of a CSS pixel in world units on the play plane. */
  unitsPerPixel(): number {
    const halfAngle = THREE.MathUtils.degToRad(this.camera.fov / 2);
    return (2 * DISTANCE * Math.tan(halfAngle)) / this.canvas.clientHeight;
  }

  /** Call when a new run starts. Builds the scenery if the level has changed. */
  reset(level: LevelDef, sim: Sim): void {
    if (level !== this.level) {
      for (const object of this.scenery) dispose(object);
      this.scenery = [createRock(sim.rail, level.startDepth), createObstacles(sim.rocks)];
      this.scene.add(...this.scenery);
      this.level = level;
    }
    this.creatures.reset();
    this.boss.reset();
    // Prepares the boss's shaders now instead of in the middle of the dive.
    if (level.boss) this.renderer.compile(this.boss.object, this.camera, this.scene);
    this.effects.reset();
    this.skills.reset();
  }

  show(events: readonly SimEvent[]): void {
    for (const event of events) {
      this.effects.burst(event);
      this.skills.show(event);
    }
  }

  render(state: SimState, alpha: number, dt: number): void {
    const { camera, sub } = state;
    this.time += dt;
    const x = lerp(camera.px, camera.x, alpha);
    const y = lerp(camera.py, camera.y, alpha);
    const heading = lerp(camera.pHeading, camera.heading, alpha);
    this.camera.position.set(x, y, DISTANCE);

    const depth = THREE.MathUtils.clamp(((this.level?.startDepth ?? 0) - y) / DARK_AT, 0, 1);
    this.water.lerpColors(SHALLOW, DEEP, depth);
    this.fog.color.copy(this.water);
    this.sun.intensity = lerp(2.6, 1.7, depth);

    // Tilt with the speed across the direction of travel, relative to the camera.
    const vx = sub.x - sub.px - (camera.x - camera.px);
    const vy = sub.y - sub.py - (camera.y - camera.py);
    const across = (vy * Math.cos(heading) - vx * Math.sin(heading)) / BALANCE.tickSeconds;
    const pitch = THREE.MathUtils.clamp(across * 0.025, -0.4, 0.4);
    this.submarine.update(
      lerp(sub.px, sub.x, alpha),
      lerp(sub.py, sub.y, alpha),
      heading,
      pitch,
      dt,
    );
    // GDD §4.2: blinks while invulnerable, and is gone when the run is lost.
    const blink = sub.invulnerable > 0 && Math.floor(this.time * 10) % 2 === 1;
    this.submarine.object.visible = state.status !== 'lost' && !blink;

    this.plankton.update(x, y);
    this.creatures.update(state, alpha, dt);
    this.boss.update(state.boss, alpha, dt);
    this.effects.update(dt);
    const { position } = this.submarine.object;
    this.skills.update(state, position.x, position.y, dt);
    this.placeBullets(state, alpha);
    this.placeCoins(state, alpha, x, y);
    this.renderer.render(this.scene, this.camera);
  }

  private placeBullets(state: SimState, alpha: number): void {
    const swarms = [this.torpedoes, this.seekers, this.bullets];
    for (const swarm of swarms) swarm.begin();
    for (const b of state.bullets) {
      const swarm =
        b.kind === 'torpedo' ? this.torpedoes : b.kind === 'seeker' ? this.seekers : this.bullets;
      if (swarm === this.bullets) this.matrix.identity();
      else this.matrix.makeRotationZ(Math.atan2(b.vy, b.vx));
      this.matrix.setPosition(lerp(b.px, b.x, alpha), lerp(b.py, b.y, alpha), 0);
      swarm.add(this.matrix);
    }
    for (const swarm of swarms) swarm.end();
  }

  private placeCoins(state: SimState, alpha: number, x: number, y: number): void {
    this.coins.begin();
    for (const c of state.coins) {
      if (Math.abs(c.x - x) > 28 || Math.abs(c.y - y) > 20) continue;
      this.matrix.makeRotationY(this.time * 3 + c.until);
      this.matrix.setPosition(lerp(c.px, c.x, alpha), lerp(c.py, c.y, alpha), 0);
      this.coins.add(this.matrix);
    }
    this.coins.end();
  }

  /** The whole play area always fits; other screen shapes see more scenery (ADR-0004). */
  private resize(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    const aspect = clientWidth / clientHeight;
    const height = Math.max(BALANCE.view.height, BALANCE.view.width / aspect);
    this.camera.aspect = aspect;
    this.camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(height / 2 / DISTANCE));
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(clientWidth, clientHeight, false);
  }
}

/** Takes an object out of the scene and frees its memory on the graphics card. */
function dispose(object: THREE.Object3D): void {
  object.removeFromParent();
  object.traverse((child) => {
    if (!(child instanceof THREE.InstancedMesh)) return;
    child.geometry.dispose();
    (child.material as THREE.Material).dispose();
    child.dispose();
  });
}
