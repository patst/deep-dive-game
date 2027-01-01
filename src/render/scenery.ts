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

const SPACING = 2.3;
/** How far rock reaches beyond the play area; more than a wide phone can show. */
const DEPTH = 9;
/** Open water down to this depth in metres: no ceiling near the surface. */
const OPEN_DEPTH = 5;

/**
 * Grey-box rock around the space the play area sweeps along the rail, so every level gets
 * matching walls for free. Only decoration: the rules don't know about it.
 */
export function createRock(rail: Rail, startDepth: number): THREE.Object3D {
  const { width, height } = BALANCE.view;
  const views = [];
  for (let s = 0; s <= rail.length; s += 1.5) views.push(sampleRail(rail, s));
  const xs = views.map((v) => v.x);
  const ys = views.map((v) => v.y);
  const rng = createRng(11);
  const near: THREE.Matrix4[] = [];
  const far: THREE.Matrix4[] = [];

  const endX = Math.max(...xs) + width / 2 + DEPTH;
  const endY = Math.min(startDepth - OPEN_DEPTH, Math.max(...ys) + height / 2 + DEPTH);
  for (let gx = Math.min(...xs) - width / 2 - DEPTH; gx < endX; gx += SPACING) {
    for (let gy = Math.min(...ys) - height / 2 - DEPTH; gy < endY; gy += SPACING) {
      const x = gx + nextRange(rng, -0.6, 0.6);
      const y = gy + nextRange(rng, -0.6, 0.6);
      // Distance to the nearest moment's play area; negative inside it.
      let gap = Infinity;
      for (const v of views) {
        gap = Math.min(
          gap,
          Math.max(Math.abs(x - v.x) - width / 2, Math.abs(y - v.y) - height / 2),
        );
      }
      if (gap > DEPTH) continue;
      if (gap > 0.6) {
        const size = nextRange(rng, 1.5, 2.3);
        near.push(rockMatrix(rng, x, y, nextRange(rng, -2.5, -0.5), size));
      } else if (nextFloat(rng) < 0.05) {
        // Big dim shapes far behind the play plane give depth.
        far.push(rockMatrix(rng, x, y, nextRange(rng, -32, -23), nextRange(rng, 2.5, 6)));
      }
    }
  }
  const group = new THREE.Group();
  group.add(rocks(near, 0x3f6672), rocks(far, 0x2c5866));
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

function rocks(matrices: THREE.Matrix4[], color: number, detail = 0): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, detail),
    new THREE.MeshLambertMaterial({ color, flatShading: true }),
    matrices.length,
  );
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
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
    0xc98f5a,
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

/** Moves `value` by whole periods until it lies within half a period of `centre`. */
function wrap(value: number, centre: number, period: number): number {
  return value - Math.round((value - centre) / period) * period;
}
