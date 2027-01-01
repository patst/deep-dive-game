import * as THREE from 'three';
import { BALANCE, type SimEvent, type SimState } from '../core';

const WAVE_SECONDS = 0.5;

/** The shield around the boat and the wave of the sonar (GDD §5.4). */
export class SkillEffects {
  readonly object = new THREE.Group();
  private readonly shield = glowing(new THREE.IcosahedronGeometry(1.9, 2), 0x7fe9ff, 0.28);
  private readonly wave = glowing(new THREE.RingGeometry(0.88, 1, 48), 0xbdf3ff, 0.8);
  private age = WAVE_SECONDS;

  constructor() {
    this.object.add(this.shield, this.wave);
    this.reset();
  }

  reset(): void {
    this.shield.visible = false;
    this.wave.visible = false;
    this.age = WAVE_SECONDS;
  }

  show({ type, x, y }: SimEvent): void {
    if (type !== 'sonar') return;
    this.age = 0;
    this.wave.position.set(x, y, 0.5);
  }

  /** `x`, `y`: where the boat is drawn. */
  update({ shield }: SimState, x: number, y: number, dt: number): void {
    // Flickers in its last second.
    this.shield.visible = shield > 1 || (shield > 0 && Math.floor(shield * 8) % 2 === 0);
    this.shield.position.set(x, y, 0);
    this.shield.rotation.y += dt;

    this.age += dt;
    const part = this.age / WAVE_SECONDS;
    this.wave.visible = part < 1;
    this.wave.scale.setScalar(BALANCE.skills.sonar.radius * Math.sqrt(Math.min(part, 1)) + 0.01);
    this.wave.material.opacity = 0.8 * (1 - Math.min(part, 1));
  }
}

function glowing(geometry: THREE.BufferGeometry, color: number, opacity: number) {
  const material = new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(geometry, material);
}
