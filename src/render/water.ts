import * as THREE from 'three';
import { ocean } from './oceanMaterial';

/** The water behind everything, lighter towards the surface, and the light rays in it. */
export class Water {
  readonly object = new THREE.Group();
  private readonly color = { value: new THREE.Color() };
  private readonly light = { value: 0 };
  private readonly rays: THREE.Mesh;

  constructor() {
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { color: this.color, light: this.light },
        vertexShader: BACK_VERTEX,
        fragmentShader: BACK_FRAGMENT,
        depthTest: false,
        depthWrite: false,
      }),
    );
    back.frustumCulled = false;
    back.renderOrder = -10;

    this.rays = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 30),
      new THREE.ShaderMaterial({
        uniforms: { time: ocean.time, light: this.light },
        vertexShader: RAYS_VERTEX,
        fragmentShader: RAYS_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.object.add(back, this.rays);
  }

  /** `light`: 1 near the surface, 0 where no daylight arrives. */
  update(x: number, y: number, color: THREE.Color, light: number): void {
    this.color.value.copy(color);
    this.light.value = light;
    this.rays.visible = light > 0.01;
    // Behind the boat and its enemies, in front of the distant rock.
    this.rays.position.set(x, y, -5);
  }
}

const BACK_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

const BACK_FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform float light;
varying vec2 vUv;
void main() {
  vec3 water = color * mix(0.6, 1.45, smoothstep(0.0, 1.0, vUv.y));
  water += vec3(0.1, 0.22, 0.2) * light * pow(vUv.y, 3.0);
  gl_FragColor = vec4(water, 1.0);
  #include <colorspace_fragment>
}
`;

const RAYS_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec2 vWorld;
void main() {
  vUv = uv;
  vec4 placed = modelMatrix * vec4(position, 1.0);
  vWorld = placed.xy;
  gl_Position = projectionMatrix * viewMatrix * placed;
}
`;

const RAYS_FRAGMENT = /* glsl */ `
uniform float time;
uniform float light;
varying vec2 vUv;
varying vec2 vWorld;
void main() {
  // All rays come from the upper left.
  float s = vWorld.x + vWorld.y * 0.45;
  float wide = sin(s * 0.31 + time * 0.16) * sin(s * 0.13 - time * 0.07);
  float fine = sin(s * 0.9 - time * 0.23) * sin(s * 0.47 + time * 0.11);
  float ray = smoothstep(0.1, 1.1, wide + 0.45 * fine + 0.25);
  float fade = smoothstep(0.0, 0.95, vUv.y);
  gl_FragColor = vec4(vec3(0.55, 0.9, 0.85) * ray * fade * light * 0.25, 1.0);
}
`;
