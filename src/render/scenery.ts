import * as THREE from 'three';
import {
  BALANCE,
  createRng,
  nextFloat,
  nextRange,
  sampleRail,
  type Rail,
  type Rock,
} from '../core';
import type { Mood } from './moods';
import { oceanMaterial } from './oceanMaterial';
import { createPlants, type GrowthSpot } from './plants';
import { wrap } from './shoals';

const SPACING = 2.3;
/** How far rock reaches beyond the play area; more than a wide phone can show. */
const DEPTH = 9;
/** Open water down to this depth in metres: no ceiling near the surface. */
const OPEN_DEPTH = 5;

/** The rocks that hurt. */
const DANGER = 0xc98f5a;
const DANGER_TOP = 0xe8bd85;

/**
 * Rock with plants around the space the play area sweeps along the rail, so every level gets
 * matching walls for free. Only decoration: the rules don't know about it.
 */
export function createRock(rail: Rail, startDepth: number, mood: Mood): THREE.Object3D {
  const { width, height } = BALANCE.view;
  const views = [];
  for (let s = 0; s <= rail.length; s += 1.5) views.push(sampleRail(rail, s));
  const xs = views.map((v) => v.x);
  const ys = views.map((v) => v.y);
  const rng = createRng(11);
  const near: THREE.Matrix4[] = [];
  const far: THREE.Matrix4[] = [];
  const spots: GrowthSpot[] = [];

  const endX = Math.max(...xs) + width / 2 + DEPTH;
  const endY = Math.min(startDepth - OPEN_DEPTH, Math.max(...ys) + height / 2 + DEPTH);
  for (let gx = Math.min(...xs) - width / 2 - DEPTH; gx < endX; gx += SPACING) {
    for (let gy = Math.min(...ys) - height / 2 - DEPTH; gy < endY; gy += SPACING) {
      const x = gx + nextRange(rng, -0.6, 0.6);
      const y = gy + nextRange(rng, -0.6, 0.6);
      // Distance to the nearest moment's play area; negative inside it.
      let gap = Infinity;
      let nearest = views[0]!;
      for (const v of views) {
        const g = Math.max(Math.abs(x - v.x) - width / 2, Math.abs(y - v.y) - height / 2);
        if (g >= gap) continue;
        gap = g;
        nearest = v;
      }
      if (gap > DEPTH) continue;
      if (gap > 0.6) {
        const size = nextRange(rng, 1.5, 2.3);
        const z = nextRange(rng, -2.5, -0.5);
        near.push(rockMatrix(rng, x, y, z, size));
        if (gap < 2.6) {
          // Plants grow towards the open water.
          const sideways =
            Math.abs(x - nearest.x) - width / 2 > Math.abs(y - nearest.y) - height / 2;
          const dx = sideways ? Math.sign(nearest.x - x) : 0;
          const dy = sideways ? 0 : Math.sign(nearest.y - y);
          const out = size * 0.75;
          spots.push({ x: x + dx * out, y: y + dy * out, z: z + size * 0.3, dx, dy });
        }
      } else if (nextFloat(rng) < 0.05) {
        // Big dim shapes far behind the play plane give depth.
        far.push(rockMatrix(rng, x, y, nextRange(rng, -32, -23), nextRange(rng, 2.5, 6)));
      }
    }
  }
  const group = new THREE.Group();
  group.add(
    rocks(near, oceanMaterial({ color: mood.rock, top: mood.rockTop })),
    rocks(far, oceanMaterial({ color: mood.farRock })),
    createPlants(spots, mood),
  );
  return group;
}

function rockMatrix(rng: ReturnType<typeof createRng>, x: number, y: number, z: number, r: number) {
  const turn = new THREE.Euler(nextFloat(rng) * 6, nextFloat(rng) * 6, 0);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(turn),
    new THREE.Vector3(r, r * nextRange(rng, 0.7, 1.1), r),
  );
}

function rocks(
  matrices: THREE.Matrix4[],
  material: THREE.Material,
  detail = 0,
): THREE.InstancedMesh {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  const rng = createRng(3);
  const shade = new THREE.Color();
  matrices.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, shade.setScalar(nextRange(rng, 0.8, 1.2)));
  });
  return mesh;
}

/** The rocks that hurt (GDD §4.5): warm and light, so they stand out from the decoration. */
export function createObstacles(obstacles: readonly Rock[]): THREE.Object3D {
  const rng = createRng(23);
  return rocks(
    obstacles.map(({ x, y, radius }) => {
      const turn = new THREE.Euler(nextFloat(rng) * 6, nextFloat(rng) * 6, 0);
      return new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, 0),
        new THREE.Quaternion().setFromEuler(turn),
        // The flat faces lie inside the radius, so the shape is drawn a little larger.
        new THREE.Vector3().setScalar(radius * 1.08),
      );
    }),
    oceanMaterial({ color: DANGER, top: DANGER_TOP }),
    1,
  );
}

/** Small drifting specks around the camera: they show speed and direction in open water. */
export class Plankton {
  readonly object: THREE.Points;
  private readonly seeds: number[] = [];
  private readonly size = { x: 52, y: 30 };

  constructor(count = 160) {
    const rng = createRng(5);
    const geometry = new THREE.BufferGeometry();
    for (let i = 0; i < count * 3; i++) this.seeds.push(nextFloat(rng));
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.object = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: 0xbfe9ee, size: 0.14, transparent: true, opacity: 0.55 }),
    );
    this.object.frustumCulled = false;
  }

  update(cameraX: number, cameraY: number): void {
    const position = this.object.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      position.setXYZ(
        i,
        wrap(this.seeds[i * 3]! * this.size.x, cameraX, this.size.x),
        wrap(this.seeds[i * 3 + 1]! * this.size.y, cameraY, this.size.y),
        -1 - this.seeds[i * 3 + 2]! * 7,
      );
    }
    position.needsUpdate = true;
  }
}
