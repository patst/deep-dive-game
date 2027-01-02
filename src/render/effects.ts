import * as THREE from 'three';
import type { SimEvent } from '../core';
import { Swarm } from './instances';

const MAX = 320;

interface Speck {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  total: number;
  size: number;
  color: THREE.Color;
}

/** Events without an entry show no specks. */
const BURSTS: Partial<
  Record<
    SimEvent['type'],
    { count: number; speed: number; size: number; life: number; colors: number[] }
  >
> = {
  destroyed: {
    count: 16,
    speed: 7,
    size: 0.34,
    life: 0.55,
    colors: [0xffffff, 0xbdf3ff, 0xffb36b],
  },
  bossDefeated: {
    count: 110,
    speed: 14,
    size: 0.7,
    life: 1.5,
    colors: [0xffffff, 0xbdf3ff, 0xffb36b, 0xa05a9a],
  },
  hurt: { count: 12, speed: 6, size: 0.26, life: 0.5, colors: [0xff5a4a, 0xffd0a0] },
  hit: { count: 3, speed: 4, size: 0.18, life: 0.25, colors: [0xfff3c4] },
  blocked: { count: 3, speed: 3, size: 0.2, life: 0.3, colors: [0xcdb892] },
  coin: { count: 5, speed: 3, size: 0.16, life: 0.35, colors: [0xffe27a] },
};

/** Short bursts of specks. Decoration only, so it runs on frame time and may use Math.random. */
export class Effects {
  private readonly specks: Speck[] = [];
  private readonly swarm = new Swarm(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ fog: false }),
    MAX,
  );
  readonly object = this.swarm.mesh;
  private readonly matrix = new THREE.Matrix4();

  burst({ type, x, y }: SimEvent): void {
    const burst = BURSTS[type];
    if (!burst) return;
    const { count, speed, size, life, colors } = burst;
    for (let i = 0; i < count && this.specks.length < MAX; i++) {
      const angle = Math.random() * Math.PI * 2;
      const fast = speed * (0.4 + Math.random() * 0.6);
      const total = life * (0.6 + Math.random() * 0.4);
      this.specks.push({
        x,
        y,
        z: 0.6,
        vx: Math.cos(angle) * fast,
        vy: Math.sin(angle) * fast,
        vz: Math.random() * 2,
        life: total,
        total,
        size: size * (0.6 + Math.random() * 0.6),
        color: new THREE.Color(colors[i % colors.length]),
      });
    }
  }

  reset(): void {
    this.specks.length = 0;
  }

  update(dt: number): void {
    this.swarm.begin();
    let kept = 0;
    for (const s of this.specks) {
      s.life -= dt;
      if (s.life <= 0) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const size = s.size * (s.life / s.total);
      this.matrix.makeScale(size, size, size).setPosition(s.x, s.y, s.z);
      this.swarm.add(this.matrix, s.color);
      this.specks[kept++] = s;
    }
    this.specks.length = kept;
    this.swarm.end();
  }
}
