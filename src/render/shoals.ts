import * as THREE from 'three';
import { createRng, nextFloat, nextRange } from '../core';
import { merge, Swarm } from './instances';

const SHOALS = 4;
const FISH = 13;
/** Shoals come back after this distance, so they fill levels of any length. */
const PERIOD = { x: 96, y: 50 };

/** Small fish far behind the play plane. Dim and distant, so nobody takes them for enemies. */
export class Shoals {
  readonly object: THREE.InstancedMesh;
  private readonly swarm: Swarm;
  private readonly material = new THREE.MeshLambertMaterial({ flatShading: true });
  private readonly shoals: { x: number; y: number; z: number; speed: number }[] = [];
  private readonly fish: { x: number; y: number; z: number; phase: number }[] = [];
  private readonly matrix = new THREE.Matrix4();

  constructor() {
    const rng = createRng(71);
    const body = new THREE.OctahedronGeometry(0.4).scale(1.5, 0.6, 0.35);
    const tail = new THREE.ConeGeometry(0.24, 0.4, 4)
      .rotateZ(-Math.PI / 2)
      .scale(1, 1, 0.3)
      .translate(-0.7, 0, 0)
      .toNonIndexed();
    this.swarm = new Swarm(merge([body, tail]), this.material, SHOALS * FISH);
    this.object = this.swarm.mesh;
    for (let i = 0; i < SHOALS; i++) {
      this.shoals.push({
        x: (i / SHOALS) * PERIOD.x + nextRange(rng, -8, 8),
        y: nextFloat(rng) * PERIOD.y,
        z: nextRange(rng, -19, -12),
        speed: nextRange(rng, 1.2, 2.2) * (i % 2 === 0 ? 1 : -1),
      });
    }
    for (let i = 0; i < FISH; i++) {
      this.fish.push({
        x: nextRange(rng, -4, 4),
        y: nextRange(rng, -1.6, 1.6),
        z: nextRange(rng, -1.5, 1.5),
        phase: nextFloat(rng) * 6,
      });
    }
  }

  setColor(color: number): void {
    this.material.color.setHex(color);
  }

  update(time: number, cameraX: number, cameraY: number): void {
    this.swarm.begin();
    for (const s of this.shoals) {
      const x = wrap(s.x + time * s.speed, cameraX, PERIOD.x);
      const y = wrap(s.y + Math.sin(time * 0.2 + s.x) * 2, cameraY, PERIOD.y);
      for (const f of this.fish) {
        const swing = Math.sin(time * 5 + f.phase) * 0.35;
        this.matrix.makeRotationY((s.speed > 0 ? 0 : Math.PI) + swing);
        this.matrix.setPosition(
          x + f.x + Math.sin(time * 0.6 + f.phase) * 0.5,
          y + f.y + Math.cos(time * 0.5 + f.phase) * 0.3,
          s.z + f.z,
        );
        this.swarm.add(this.matrix);
      }
    }
    this.swarm.end();
  }
}

/** Moves `value` by whole periods until it lies within half a period of `centre`. */
export function wrap(value: number, centre: number, period: number): number {
  return value - Math.round((value - centre) / period) * period;
}
