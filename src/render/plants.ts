import * as THREE from 'three';
import { createRng, nextFloat, nextRange } from '../core';
import { merge } from './instances';
import type { Mood } from './moods';
import { oceanMaterial } from './oceanMaterial';

/** A place on the rock where something can grow, and the direction into the open water. */
export interface GrowthSpot {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Seaweed on the ground, corals and sponges on all sides. Decoration only. */
export function createPlants(spots: readonly GrowthSpot[], mood: Mood): THREE.Object3D {
  const rng = createRng(37);
  const kinds = [
    { geometry: weed(), sway: true, colors: mood.weed, placed: [] as THREE.Matrix4[] },
    { geometry: coral(), sway: false, colors: mood.coral, placed: [] as THREE.Matrix4[] },
    { geometry: sponge(), sway: false, colors: mood.coral, placed: [] as THREE.Matrix4[] },
  ] as const;
  for (const { x, y, z, dx, dy } of spots) {
    if (nextFloat(rng) < 0.35) continue;
    const ground = dy > 0.7;
    const kind = ground && nextFloat(rng) < 0.6 ? kinds[0] : kinds[nextFloat(rng) < 0.5 ? 1 : 2];
    const lean = nextRange(rng, -0.35, 0.35);
    const direction = new THREE.Vector3(dx, dy, 0.25).applyAxisAngle(FORWARD, lean).normalize();
    const turn = new THREE.Quaternion()
      .setFromUnitVectors(UP, direction)
      .multiply(new THREE.Quaternion().setFromAxisAngle(UP, nextFloat(rng) * 6));
    const size = nextRange(rng, 0.7, 1.25);
    kind.placed.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        turn,
        new THREE.Vector3().setScalar(size),
      ),
    );
  }
  const group = new THREE.Group();
  for (const { geometry, sway, colors, placed } of kinds) {
    const material = oceanMaterial({ sway, glow: mood.glow });
    const mesh = new THREE.InstancedMesh(geometry, material, placed.length);
    const color = new THREE.Color();
    placed.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setHex(colors[Math.floor(nextFloat(rng) * colors.length)]!));
    });
    group.add(mesh);
  }
  return group;
}

const FORWARD = new THREE.Vector3(0, 0, 1);

/** All parts need the same attributes to be merged. */
const plain = (geometry: THREE.BufferGeometry) =>
  geometry.index ? geometry.toNonIndexed() : geometry;

function weed(): THREE.BufferGeometry {
  const blade = (height: number, x: number, z: number, lean: number) =>
    plain(
      new THREE.ConeGeometry(0.17, height, 4, 4)
        .scale(1, 1, 0.35)
        .translate(0, height / 2, 0)
        .rotateZ(lean)
        .translate(x, 0, z),
    );
  return merge([
    blade(2.9, 0, 0, 0.04),
    blade(2.2, 0.3, 0.1, -0.16),
    blade(1.9, -0.3, -0.1, 0.2),
    blade(1.4, 0.1, 0.25, -0.3),
  ]);
}

/** Branches that fork once. */
function coral(): THREE.BufferGeometry {
  const branch = (length: number, lean: number, turn: number, height: number) =>
    plain(
      new THREE.CylinderGeometry(0.1, 0.16, length, 5)
        .translate(0, length / 2, 0)
        .rotateZ(lean)
        .translate(0, height, 0)
        .rotateY(turn),
    );
  return merge([
    branch(1.3, 0, 0, 0),
    branch(0.9, 0.7, 0.4, 0.35),
    branch(0.9, 0.75, 2.5, 0.5),
    branch(0.8, 0.65, 4.4, 0.25),
    branch(0.55, 0.5, 1.4, 0.85),
    branch(0.55, 0.5, 3.6, 0.9),
  ]);
}

/** A group of tubes. */
function sponge(): THREE.BufferGeometry {
  const tube = (height: number, x: number, z: number) =>
    plain(new THREE.CylinderGeometry(0.27, 0.16, height, 7).translate(x, height / 2, z));
  return merge([tube(1.2, 0, 0), tube(0.85, 0.42, 0.1), tube(0.65, -0.35, 0.22)]);
}
