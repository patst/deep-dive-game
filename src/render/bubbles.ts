import * as THREE from 'three';

const MAX = 220;

interface Bubble {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

/** Rising bubbles in one draw call. Decoration only, so they may use Math.random. */
export class Bubbles {
  readonly object: THREE.Points;
  private readonly bubbles: Bubble[] = [];
  private readonly data = new Float32Array(MAX * 4);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly height = { value: 1 };

  constructor() {
    const attribute = new THREE.BufferAttribute(this.data, 4);
    attribute.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('bubble', attribute);
    this.geometry.setDrawRange(0, 0);
    this.object = new THREE.Points(
      this.geometry,
      new THREE.ShaderMaterial({
        uniforms: { height: this.height },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.object.frustumCulled = false;
  }

  /** Height of the canvas in device pixels. */
  resize(height: number): void {
    this.height.value = height;
  }

  reset(): void {
    this.bubbles.length = 0;
  }

  /** `vx`, `vy`: the push that they get; `spread` in world units. */
  emit(count: number, x: number, y: number, vx: number, vy: number, spread: number): void {
    const around = () => (Math.random() * 2 - 1) * spread;
    for (let i = 0; i < count && this.bubbles.length < MAX; i++) {
      this.bubbles.push({
        x: x + around(),
        y: y + around(),
        z: Math.random() * 1.6 - 0.8,
        vx: vx + around() * 2,
        vy: vy + around() * 2,
        life: 0.7 + Math.random() * 0.9,
        size: 0.08 + Math.random() ** 2 * 0.26,
      });
    }
  }

  update(dt: number): void {
    let kept = 0;
    for (const b of this.bubbles) {
      b.life -= dt;
      if (b.life <= 0) continue;
      // The push wears off, then they rise; big ones faster.
      const slow = Math.exp(-3 * dt);
      b.vx *= slow;
      b.vy = b.vy * slow + (1 - slow) * (1.2 + b.size * 6);
      b.x += (b.vx + Math.sin(b.life * 9 + b.size * 50) * 0.3) * dt;
      b.y += b.vy * dt;
      this.data.set([b.x, b.y, b.z, b.size * Math.min(1, b.life * 4)], kept * 4);
      this.bubbles[kept++] = b;
    }
    this.bubbles.length = kept;
    this.geometry.setDrawRange(0, kept);
    this.geometry.getAttribute('bubble').needsUpdate = true;
  }
}

const VERTEX = /* glsl */ `
attribute vec4 bubble;
uniform float height;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(bubble.xyz, 1.0);
  gl_PointSize = bubble.w * projectionMatrix[1][1] * height / gl_Position.w;
}
`;

const FRAGMENT = /* glsl */ `
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float rim = smoothstep(0.55, 0.9, r);
  float shine = 1.0 - smoothstep(0.1, 0.35, length(p - vec2(-0.35, -0.35)));
  gl_FragColor = vec4(0.85, 0.98, 1.0, 0.1 + 0.5 * rim + 0.7 * shine);
}
`;
