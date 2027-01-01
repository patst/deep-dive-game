import * as THREE from 'three';
import { BALANCE, type EnemyKind, type SimState } from '../core';
import { merge, part, Swarm } from './instances';

const MAX_PER_KIND = 48;
const FLASH_SECONDS = 0.09;
const NORMAL = new THREE.Color(1, 1, 1);
const FLASH = new THREE.Color(4, 4, 4);
const UPRIGHT = new THREE.Matrix4().makeRotationX(Math.PI);

/** Draws all enemies (GDD §4.4): one draw call per kind. Models look along +x. */
export class Creatures {
  readonly object = new THREE.Group();
  private readonly swarms: Record<EnemyKind, Swarm>;
  /** Last seen health and time of the last hit, per enemy id. */
  private readonly seen = new Map<number, { health: number; flash: number }>();
  private readonly matrix = new THREE.Matrix4();
  private readonly extra = new THREE.Matrix4();

  constructor() {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const swarm = (geometry: THREE.BufferGeometry) => {
      const made = new Swarm(geometry, material, MAX_PER_KIND);
      this.object.add(made.mesh);
      return made;
    };
    this.swarms = { fish: swarm(fish()), mine: swarm(mine()), puffer: swarm(puffer()) };
  }

  /** Forgets the enemies of the previous run. */
  reset(): void {
    this.seen.clear();
  }

  update({ enemies, sub }: SimState, alpha: number, dt: number): void {
    for (const swarm of Object.values(this.swarms)) swarm.begin();
    for (const e of enemies) {
      const x = THREE.MathUtils.lerp(e.px, e.x, alpha);
      const y = THREE.MathUtils.lerp(e.py, e.y, alpha);
      if (e.kind === 'mine') {
        this.matrix.makeRotationY(e.age * 0.6 + e.phase);
      } else {
        const fromAbove = Math.cos(e.age * BALANCE.enemies.fish.swayRate + e.phase);
        const angle =
          e.kind === 'fish'
            ? e.heading + Math.PI - fromAbove * 0.35
            : Math.atan2(sub.y - y, sub.x - x);
        this.matrix.makeRotationZ(angle);
        // Without this, everything that looks to the left would swim upside down.
        if (Math.cos(angle) < -0.01) this.matrix.multiply(UPRIGHT);
        if (e.kind === 'puffer' && e.mode === 'hold') {
          // It swells just before it shoots.
          const swell = 1 + 0.25 * Math.max(0, 1 - e.shotTime / 0.5);
          this.matrix.multiply(this.extra.makeScale(swell, swell, swell));
        }
      }
      this.matrix.setPosition(x, y, 0);

      const memory = this.seen.get(e.id) ?? { health: e.health, flash: 0 };
      if (e.health < memory.health) memory.flash = FLASH_SECONDS;
      memory.health = e.health;
      memory.flash -= dt;
      this.seen.set(e.id, memory);
      this.swarms[e.kind].add(this.matrix, memory.flash > 0 ? FLASH : NORMAL);
    }
    for (const swarm of Object.values(this.swarms)) swarm.end();
  }
}

function eyes(x: number, y: number, z: number, size: number): THREE.BufferGeometry[] {
  return [-1, 1].flatMap((side) => [
    part(new THREE.IcosahedronGeometry(size, 1).translate(x, y, side * z), 0xffffff),
    part(
      new THREE.IcosahedronGeometry(size * 0.55, 1).translate(
        x + size * 0.45,
        y,
        side * (z + size * 0.6),
      ),
      0x14202b,
    ),
  ]);
}

function fish(): THREE.BufferGeometry {
  const body = new THREE.IcosahedronGeometry(0.62, 1).scale(1.25, 0.85, 0.55);
  const tail = new THREE.ConeGeometry(0.5, 0.6, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.25);
  const fin = new THREE.ConeGeometry(0.28, 0.5, 4).scale(1, 1, 0.3).rotateZ(0.5);
  const jaw = new THREE.ConeGeometry(0.25, 0.35, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.9);
  return merge([
    part(body, 0xd94f5c),
    part(tail.translate(-0.95, 0, 0), 0xa82f45),
    part(fin.translate(-0.1, 0.62, 0), 0xa82f45),
    part(jaw.translate(0.78, -0.15, 0), 0xf7d9c4),
    ...eyes(0.42, 0.18, 0.24, 0.13),
  ]);
}

/** Evenly spread directions, for spikes. */
function directions(count: number): THREE.Vector3[] {
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const turn = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - y * y);
    return new THREE.Vector3(Math.cos(turn) * r, y, Math.sin(turn) * r);
  });
}

function spikes(count: number, from: number, length: number, width: number, color: number) {
  const up = new THREE.Vector3(0, 1, 0);
  return directions(count).map((direction) => {
    const turn = new THREE.Quaternion().setFromUnitVectors(up, direction);
    const at = direction.clone().multiplyScalar(from + length / 2);
    return part(
      new THREE.ConeGeometry(width, length, 5).applyQuaternion(turn).translate(at.x, at.y, at.z),
      color,
    );
  });
}

function mine(): THREE.BufferGeometry {
  return merge([
    part(new THREE.IcosahedronGeometry(0.72, 1), 0x4b5568),
    ...spikes(14, 0.65, 0.4, 0.13, 0xff8a5c),
  ]);
}

function puffer(): THREE.BufferGeometry {
  const tail = new THREE.ConeGeometry(0.4, 0.6, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.25);
  const mouth = new THREE.TorusGeometry(0.2, 0.09, 6, 10).rotateY(Math.PI / 2);
  return merge([
    part(new THREE.IcosahedronGeometry(0.95, 2), 0xe9c84a),
    ...spikes(26, 0.88, 0.32, 0.1, 0xb98a1f),
    part(tail.translate(-1.2, 0, 0), 0xb98a1f),
    part(mouth.translate(0.93, -0.1, 0), 0xe0705a),
    ...eyes(0.62, 0.35, 0.55, 0.2),
  ]);
}
