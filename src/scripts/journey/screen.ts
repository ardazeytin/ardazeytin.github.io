import * as THREE from 'three';
import { instanced, lightBlock, turnBlock } from '../blocks/shared';
import { lookInside } from '../media';

export const SCREEN_W = 4.7;
export const SCREEN_H = SCREEN_W * 9 / 16;

/** A large curved view, sharp from edge to edge, that you can look into from the side. */
export function buildScreen(map: THREE.IUniform, look: THREE.IUniform<THREE.Vector2>, time: THREE.IUniform, tint: THREE.Color) {
  const group = new THREE.Group(), geometry = new THREE.PlaneGeometry(SCREEN_W, SCREEN_H, 48, 1), at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, at.getX(i) ** 2 * 0.055);
  const picture = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, uniforms: { uMap: map, uLook: look }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec2 uLook; varying vec2 vUv; ${lookInside}
      void main() {
        vec2 size = vec2(${SCREEN_W.toFixed(3)}, ${SCREEN_H.toFixed(3)}), q = abs(vUv - 0.5) * size - size * 0.5 + 0.12;
        float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.12;
        vec3 c = lookInside(uMap, vUv, uLook) + smoothstep(-0.03, 0.0, edge) * 0.35;
        gl_FragColor = vec4(c, 1.0 - smoothstep(-0.008, 0.004, edge));
      }`,
  }));
  // Blocks in the colour of the scene break out of the picture and drop to the ground.
  const count = 90, seeds = new Float32Array(count * 4).map(() => Math.random()), spill = instanced(count, true);
  spill.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  const blocks = new THREE.Mesh(spill, new THREE.ShaderMaterial({
    uniforms: { uMap: map, uTime: time, uTint: { value: tint } },
    vertexShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uTime; uniform vec3 uTint; attribute vec4 aSeed; varying vec3 vNormal, vColour; ${lookInside} ${turnBlock}
      void main() {
        float t = fract(uTime * (0.07 + aSeed.w * 0.06) + aSeed.z * 9.0), side = aSeed.x < 0.5 ? -1.0 : 1.0;
        vec2 from = aSeed.w < 0.45 ? vec2(side * 0.5, aSeed.y - 0.5) : vec2(aSeed.x - 0.5, -0.5);
        vec3 at = vec3(from * vec2(${SCREEN_W.toFixed(2)}, ${SCREEN_H.toFixed(2)}), 0.0);
        at.z += at.x * at.x * 0.055 + t * (0.4 + aSeed.y);
        at.xy += normalize(from + vec2(0.001)) * t * (0.35 + aSeed.x * 0.5);
        at.y -= t * t * 1.5;
        mat3 spin = turnBlock(t * (3.0 + aSeed.x * 5.0));
        vColour = mix(pictureOf(uMap, from * 0.96 + 0.5), uTint, 0.3);
        vNormal = mat3(modelMatrix) * (spin * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + spin * position * (0.05 + aSeed.y * 0.1) * sin(t * 3.14159), 1.0);
      }`,
    fragmentShader: `varying vec3 vNormal, vColour; ${lightBlock} void main() { gl_FragColor = vec4(lightBlock(vColour, normalize(vNormal)), 1.0); }`,
  }));
  blocks.frustumCulled = false;
  group.add(picture, blocks);
  return group;
}
