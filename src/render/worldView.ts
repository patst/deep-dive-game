import * as THREE from 'three';
import { BALANCE, type Rail, type SimState } from '../core';
import { createRock, Plankton } from './scenery';
import { Submarine } from './submarine';

const FOV = 40;
const DISTANCE = BALANCE.view.height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const SHALLOW = new THREE.Color(0x1f7f95);
const DEEP = new THREE.Color(0x06202e);
/** World depth at which the water is darkest. */
const DARK_AT = 75;
const MAX_TORPEDOES = 64;

const lerp = THREE.MathUtils.lerp;

/** Draws the simulation state. Reads it only, and interpolates between the last two ticks. */
export class WorldView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 1, 90);
  private readonly water = new THREE.Color();
  private readonly fog = new THREE.Fog(0, DISTANCE, DISTANCE + 34);
  private readonly sun = new THREE.HemisphereLight(0xd8fbff, 0x12323d, 2.6);
  private readonly submarine = new Submarine();
  private readonly plankton = new Plankton();
  private readonly torpedoes: THREE.InstancedMesh;
  private readonly testBullets: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    rail: Rail,
    maxTestBullets: number,
    lowQuality: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQuality });
    this.renderer.setPixelRatio(lowQuality ? 0.5 : Math.min(window.devicePixelRatio, 2));
    this.scene.background = this.water;
    this.scene.fog = this.fog;
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(-4, 10, 12);

    const torpedoShape = new THREE.CapsuleGeometry(0.16, 0.6, 3, 8).rotateZ(Math.PI / 2);
    this.torpedoes = instances(torpedoShape, 0xffe08a, MAX_TORPEDOES);
    const ball = new THREE.IcosahedronGeometry(BALANCE.testBullets.radius, 1);
    this.testBullets = instances(ball, 0xff5fa2, maxTestBullets);

    this.scene.add(
      this.sun,
      key,
      createRock(rail),
      this.submarine.object,
      this.plankton.object,
      this.torpedoes,
      this.testBullets,
    );
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** Size of a CSS pixel in world units on the play plane. */
  unitsPerPixel(): number {
    const halfAngle = THREE.MathUtils.degToRad(this.camera.fov / 2);
    return (2 * DISTANCE * Math.tan(halfAngle)) / this.canvas.clientHeight;
  }

  render(state: SimState, alpha: number, dt: number): void {
    const { camera, sub } = state;
    const x = lerp(camera.px, camera.x, alpha);
    const y = lerp(camera.py, camera.y, alpha);
    const heading = lerp(camera.pHeading, camera.heading, alpha);
    this.camera.position.set(x, y, DISTANCE);

    const depth = THREE.MathUtils.clamp(-y / DARK_AT, 0, 1);
    this.water.lerpColors(SHALLOW, DEEP, depth);
    this.fog.color.copy(this.water);
    this.sun.intensity = lerp(2.6, 1.5, depth);

    // Tilt with the speed across the direction of travel, relative to the camera.
    const vx = sub.x - sub.px - (camera.x - camera.px);
    const vy = sub.y - sub.py - (camera.y - camera.py);
    const across = (vy * Math.cos(heading) - vx * Math.sin(heading)) / BALANCE.tickSeconds;
    const pitch = THREE.MathUtils.clamp(across * 0.025, -0.4, 0.4);
    this.submarine.update(
      lerp(sub.px, sub.x, alpha),
      lerp(sub.py, sub.y, alpha),
      heading,
      pitch,
      dt,
    );
    this.plankton.update(x, y);
    this.placeBullets(state, alpha);
    this.renderer.render(this.scene, this.camera);
  }

  private placeBullets(state: SimState, alpha: number): void {
    let torpedoes = 0;
    let tests = 0;
    for (const b of state.bullets) {
      if (b.kind === 'torpedo') {
        if (torpedoes >= MAX_TORPEDOES) continue;
        this.matrix.makeRotationZ(Math.atan2(b.vy, b.vx));
      } else {
        this.matrix.identity();
      }
      this.matrix.setPosition(lerp(b.px, b.x, alpha), lerp(b.py, b.y, alpha), 0);
      if (b.kind === 'torpedo') this.torpedoes.setMatrixAt(torpedoes++, this.matrix);
      else this.testBullets.setMatrixAt(tests++, this.matrix);
    }
    this.torpedoes.count = torpedoes;
    this.testBullets.count = tests;
    this.torpedoes.instanceMatrix.needsUpdate = true;
    this.testBullets.instanceMatrix.needsUpdate = true;
  }

  /** The whole play area always fits; other screen shapes see more scenery (ADR-0004). */
  private resize(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    const aspect = clientWidth / clientHeight;
    const height = Math.max(BALANCE.view.height, BALANCE.view.width / aspect);
    this.camera.aspect = aspect;
    this.camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(height / 2 / DISTANCE));
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(clientWidth, clientHeight, false);
  }
}

function instances(geometry: THREE.BufferGeometry, color: number, max: number) {
  const material = new THREE.MeshBasicMaterial({ color, fog: false });
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, max));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Instances move every frame; bounds of the first frame would hide them.
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}
