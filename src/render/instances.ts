import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Gives a shape one colour, so that many parts can become one mesh (one draw call). */
export function part(geometry: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const { count } = plain.getAttribute('position');
  const { r, g, b } = new THREE.Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  plain.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return plain;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(parts);
}

/** A pair of eyes that look along +x. */
export function eyes(x: number, y: number, z: number, size: number): THREE.BufferGeometry[] {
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

/** An instanced mesh that is refilled every frame: `begin`, `add` for each thing, `end`. */
export class Swarm {
  readonly mesh: THREE.InstancedMesh;
  private used = 0;

  constructor(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    private readonly max: number,
  ) {
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, max));
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances move every frame; bounds of the first frame would hide them.
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  begin(): void {
    this.used = 0;
  }

  add(matrix: THREE.Matrix4, color?: THREE.Color): void {
    if (this.used >= this.max) return;
    this.mesh.setMatrixAt(this.used, matrix);
    if (color) this.mesh.setColorAt(this.used, color);
    this.used++;
  }

  end(): void {
    this.mesh.count = this.used;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
