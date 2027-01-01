import * as THREE from 'three';

/** Grey-box submarine, built in code. It looks along +x; its group is turned to the heading. */
export class Submarine {
  readonly object = new THREE.Group();
  private readonly hull = new THREE.Group();
  private readonly propeller = new THREE.Group();

  constructor() {
    const body = new THREE.MeshLambertMaterial({ color: 0xf2703d });
    const dark = new THREE.MeshLambertMaterial({ color: 0x7c2f22 });
    const metal = new THREE.MeshLambertMaterial({ color: 0xc9d3d6 });
    const glass = new THREE.MeshLambertMaterial({ color: 0xbdf3ff, emissive: 0x4fa7ba });
    const add = (
      parent: THREE.Group,
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    add(this.hull, new THREE.CapsuleGeometry(0.62, 1.3, 6, 14), body, 0, 0, 0).rotation.z =
      Math.PI / 2;
    add(this.hull, new THREE.SphereGeometry(0.44, 14, 10), glass, 0.95, 0.08, 0);
    add(this.hull, new THREE.CylinderGeometry(0.3, 0.38, 0.55, 12), body, -0.05, 0.75, 0);
    add(this.hull, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), metal, -0.05, 1.2, 0);
    add(this.hull, new THREE.BoxGeometry(0.3, 0.1, 0.1), metal, 0.08, 1.42, 0);
    for (const x of [-0.5, 0.1]) {
      add(
        this.hull,
        new THREE.CylinderGeometry(0.17, 0.17, 0.1, 12),
        glass,
        x,
        0.1,
        0.6,
      ).rotation.x = Math.PI / 2;
    }
    add(this.hull, new THREE.BoxGeometry(0.45, 1.3, 0.1), dark, -1.1, 0, 0);
    add(this.hull, new THREE.BoxGeometry(0.45, 0.1, 1.3), dark, -1.1, 0, 0);
    this.propeller.position.x = -1.42;
    add(this.propeller, new THREE.BoxGeometry(0.08, 1, 0.2), metal, 0, 0, 0);
    add(this.propeller, new THREE.BoxGeometry(0.08, 0.2, 1), metal, 0, 0, 0);
    this.hull.add(this.propeller);
    this.object.add(this.hull);
  }

  /** `pitch`: extra tilt from steering across the direction of travel. */
  update(x: number, y: number, heading: number, pitch: number, dt: number): void {
    this.object.position.set(x, y, 0);
    const ease = 1 - Math.exp(-dt * 10);
    // Rolls over while turning to the left, so the tower never points down.
    const roll = Math.PI * THREE.MathUtils.smoothstep(-Math.cos(heading), 0, 0.8);
    this.hull.rotation.x = 0.25 * Math.cos(roll) + roll;
    this.hull.rotation.z += (pitch * Math.cos(roll) - this.hull.rotation.z) * ease;
    this.object.rotation.z = heading;
    this.propeller.rotation.x += dt * 14;
  }
}
