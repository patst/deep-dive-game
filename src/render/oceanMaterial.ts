import * as THREE from 'three';

/** Shared by all ocean materials; `WorldView` sets them once per frame. */
export const ocean = {
  time: { value: 0 },
  /** Strength of the moving light patterns on the rock: strong near the surface. */
  caustics: { value: 0 },
};

interface OceanOptions {
  color?: number;
  /** Colour of the faces that look up. */
  top?: number;
  /** Bends with the water, more towards the tip (+y of the model). */
  sway?: boolean;
  /** 0 to 1: shines by itself. */
  glow?: number;
}

/** The standard flat-shaded material plus light patterns, lighter tops and swaying. */
export function oceanMaterial(options: OceanOptions): THREE.MeshLambertMaterial {
  const { color = 0xffffff, top, sway = false, glow = 0 } = options;
  const material = new THREE.MeshLambertMaterial({
    color,
    flatShading: true,
    side: sway ? THREE.DoubleSide : THREE.FrontSide,
  });
  const defines: Record<string, string> = {};
  if (top !== undefined) defines.OCEAN_TOP = '';
  if (sway) defines.OCEAN_SWAY = '';
  material.defines = { ...material.defines, ...defines };
  const uniforms = {
    oceanTime: ocean.time,
    oceanCaustics: ocean.caustics,
    oceanTop: { value: new THREE.Color(top ?? color) },
    oceanGlow: { value: glow },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n${FRAGMENT_BODY}`,
      );
  };
  return material;
}

const VERTEX_HEAD = /* glsl */ `
uniform float oceanTime;
varying vec3 vOceanPosition;
`;

const VERTEX_BODY = /* glsl */ `
{
  vec4 placed = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    #ifdef OCEAN_SWAY
      float bend = transformed.y * transformed.y * 0.05;
      transformed.x += sin(oceanTime * 1.4 + instanceMatrix[3].x * 0.6 + transformed.y * 0.9) * bend;
      placed.x = transformed.x;
    #endif
    placed = instanceMatrix * placed;
  #endif
  vOceanPosition = (modelMatrix * placed).xyz;
}
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float oceanTime;
uniform float oceanCaustics;
uniform float oceanGlow;
uniform vec3 oceanTop;
varying vec3 vOceanPosition;
`;

// The camera never rotates, so the normal in view space is also the one in the world.
const FRAGMENT_BODY = /* glsl */ `
#ifdef OCEAN_TOP
  diffuseColor.rgb = mix(diffuseColor.rgb, oceanTop, smoothstep(0.35, 0.75, normal.y) * 0.8);
#endif
if (oceanCaustics > 0.0) {
  vec2 p = vOceanPosition.xy * 0.9 + vOceanPosition.z * 0.4;
  float a = sin(p.x + oceanTime * 0.9 + 1.7 * sin(p.y * 0.8 - oceanTime * 0.5));
  float b = sin(p.y * 1.3 - oceanTime * 0.7 + 1.7 * sin(p.x * 0.7 + oceanTime * 0.4));
  float web = pow(1.0 - 0.5 * abs(a + b), 6.0);
  totalEmissiveRadiance += web * oceanCaustics * (0.35 + 0.65 * max(normal.y, 0.0)) * vec3(0.5, 0.8, 0.75);
}
totalEmissiveRadiance += diffuseColor.rgb * oceanGlow;
`;
