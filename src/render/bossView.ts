import * as THREE from 'three';
import { isAngry, type Boss, type BossAttack } from '../core';
import { eyes, merge, part } from './instances';

const FLASH_SECONDS = 0.07;
/** The lure announces the next attack by its colour (GDD §4.3). */
const LURE: Record<BossAttack | 'calm', THREE.Color> = {
  calm: new THREE.Color(0xbff6ff),
  fan: new THREE.Color(0xff5fa2),
  call: new THREE.Color(0x7dff6b),
  dash: new THREE.Color(0xff3b1f),
};

/** Draws the anglerfish (GDD §4.3). The model looks along +x. */
export class BossView {
  readonly object = new THREE.Group();
  private readonly skin = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly light = new THREE.MeshBasicMaterial({ fog: false });
  private readonly halo = new THREE.MeshBasicMaterial({
    fog: false,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  private readonly jaw = new THREE.Mesh(jaw(), this.skin);
  private readonly lure = new THREE.Group();
  private readonly glow: THREE.Mesh;
  private health = 0;
  private flash = 0;

  constructor() {
    const ball = new THREE.IcosahedronGeometry(0.38, 2);
    this.glow = new THREE.Mesh(ball, this.halo);
    this.lure.add(new THREE.Mesh(ball, this.light), this.glow);
    this.lure.position.set(3.1, 2.3, 0);
    this.jaw.position.set(0.5, -0.7, 0);
    this.object.add(new THREE.Mesh(body(), this.skin), this.jaw, this.lure);
    this.reset();
  }

  reset(): void {
    this.object.visible = false;
    this.object.rotation.y = Math.PI;
    this.health = 0;
    this.flash = 0;
  }

  update(boss: Boss | null, alpha: number, dt: number): void {
    this.object.visible = boss !== null && boss.health > 0;
    if (!boss) return;
    this.object.position.set(
      THREE.MathUtils.lerp(boss.px, boss.x, alpha),
      THREE.MathUtils.lerp(boss.py, boss.y, alpha),
      0,
    );
    const ease = 1 - Math.exp(-10 * dt);
    const { rotation } = this.object;
    // Turns around through the picture plane to swim back after a dash.
    rotation.y += ((boss.mode === 'return' ? 0 : Math.PI) - rotation.y) * ease;

    const attacking = boss.mode === 'windup' || boss.mode === 'dash';
    const open = attacking ? 0.55 : 0.12 + 0.06 * Math.sin(boss.age * 2);
    this.jaw.rotation.z += (-open - this.jaw.rotation.z) * ease;

    const color = LURE[attacking ? boss.attack : 'calm'];
    this.light.color.copy(color);
    this.halo.color.copy(color);
    const pulse = attacking ? 3.6 + Math.sin(boss.age * 30) : 1.9 + 0.2 * Math.sin(boss.age * 3);
    this.glow.scale.setScalar(pulse);

    if (boss.health < this.health) this.flash = FLASH_SECONDS;
    this.health = boss.health;
    this.flash -= dt;
    if (this.flash > 0) this.skin.emissive.setHex(0x777777);
    else this.skin.emissive.setHex(isAngry(boss) ? 0x3a0808 : 0x000000);
  }
}

const SKIN = 0x6d4a86;
const FIN = 0xa05a9a;
const TOOTH = 0xfff3d6;

/** A row of teeth along the edge of the mouth. */
function teeth(y: number, pointing: 1 | -1): THREE.BufferGeometry[] {
  return [-1, -0.6, -0.2, 0.2, 0.6, 1].map((turn) => {
    const tooth = new THREE.ConeGeometry(0.15, 0.6, 4);
    if (pointing < 0) tooth.rotateX(Math.PI);
    return part(tooth.translate(Math.cos(turn) * 2, y, Math.sin(turn) * 1.5), TOOTH);
  });
}

function body(): THREE.BufferGeometry {
  const fin = (width: number, length: number) =>
    new THREE.ConeGeometry(width, length, 4).scale(1, 1, 0.2);
  // The rod is an arc from the forehead to the lure.
  const rod = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.5, 1.7, 0),
    new THREE.Vector3(1.6, 3.9, 0),
    new THREE.Vector3(3.1, 2.4, 0),
  );
  return merge([
    part(new THREE.IcosahedronGeometry(2.1, 2).scale(1.1, 0.95, 0.8).translate(-0.1, 0.2, 0), SKIN),
    part(new THREE.IcosahedronGeometry(1.1, 1).scale(1.4, 0.8, 0.6).translate(-2, 0.2, 0), SKIN),
    part(
      fin(1.3, 1.7)
        .rotateZ(-Math.PI / 2)
        .translate(-3.5, 0.2, 0),
      FIN,
    ),
    part(fin(0.9, 1.4).rotateZ(0.5).translate(-0.9, 2.3, 0), FIN),
    part(fin(0.6, 1.2).rotateZ(2).translate(-0.9, -0.5, 1.8), FIN),
    part(new THREE.TubeGeometry(rod, 12, 0.09, 5), FIN),
    // A dark mouth behind the teeth.
    part(
      new THREE.IcosahedronGeometry(1.5, 1).scale(1.25, 0.4, 0.9).translate(0.5, -0.6, 0),
      0x2a1030,
    ),
    ...teeth(-0.55, -1),
    ...eyes(1.2, 1.05, 1.1, 0.4),
  ]);
}

/** Turns around its hinge at the origin. */
function jaw(): THREE.BufferGeometry {
  return merge([
    part(new THREE.IcosahedronGeometry(1.5, 1).scale(1.2, 0.42, 1).translate(0.3, -0.5, 0), SKIN),
    ...teeth(0, 1).map((tooth) => tooth.scale(0.9, 0.9, 0.9).translate(-0.1, -0.1, 0)),
  ]);
}
