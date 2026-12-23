import * as THREE from 'three';
import { instanced, lightBlock, turnBlock } from '../blocks/shared';

/** The valley winds, and so does the camera that follows it. */
export const bend = (z: number) => Math.sin(z * 0.055) * 3.2;
const LIGHTS = 3;

const common = /* glsl */ `
  uniform vec3 uEye, uLightAt[${LIGHTS}], uLight[${LIGHTS}]; uniform float uTime, uEnd;
  float hash(vec2 p) { p = fract(p * vec2(0.1731, 0.2917)); p += dot(p, p + 31.32); return fract(p.x * p.y * 95.43); }
  vec3 glow(vec3 at, vec3 n) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < ${LIGHTS}; i++) {
      vec3 to = uLightAt[i] - at; float d = dot(to, to);
      sum += uLight[i] * (0.35 + 0.65 * max(dot(n, normalize(to)), 0.0)) * 3.4 / (1.6 + d * 0.55);
    }
    return sum;
  }
  vec3 fog(vec3 c, float d) { return mix(c, vec3(0.0902, 0.098, 0.1098), smoothstep(9.0, 34.0, d)); }`;

/** Endless ground of blocks. The grid travels with the camera, but every block keeps its own place in the world. */
export function buildLand(shared: Record<string, THREE.IUniform>, columns: number, rows: number, cell: number) {
  const count = columns * rows, cells = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) cells.set([(i % columns) - columns / 2, Math.floor(i / columns)], i * 2);
  const geometry = instanced(count);
  geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `
      uniform vec3 uTouch; attribute vec2 aCell; varying vec3 vNormal, vAt; varying float vRnd, vTop; ${common}
      void main() {
        const float s = ${cell.toFixed(3)};
        vec2 id = aCell * vec2(1.0, -1.0) + floor(uEye.xz / s) + vec2(0.0, 6.0);
        vec2 p = (id + 0.5) * s;
        float rnd = hash(id), away = abs(p.x - sin(p.y * 0.055) * 3.2);
        float hills = 0.5 + 0.5 * sin(p.x * 0.42 + p.y * 0.23) * cos(p.y * 0.31 - p.x * 0.17);
        float h = smoothstep(2.6, 10.0, away) * (0.7 + hills * 2.6 + rnd * 1.1) + rnd * 0.16;
        h += (sin(p.x * 0.9 + uTime * 0.8) + sin(p.y * 1.1 - uTime * 0.9 + p.x * 0.5)) * 0.06;
        float d = distance(p, uTouch.xy);
        h += (exp(-d * d * 0.55) * (0.45 + rnd * 0.7) + sin(d * 3.0 - uTime * 5.0) * exp(-d * 0.55) * 0.12) * uTouch.z;
        vRnd = rnd; vTop = position.y + 0.5; vNormal = normal;
        vAt = vec3(p.x, h - 2.0, p.y) + position * vec3(s * 0.997, 4.0, s * 0.997);
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal, vAt; varying float vRnd, vTop; ${common} ${lightBlock}
      void main() {
        vec3 n = normalize(vNormal), base = mix(vec3(0.155, 0.168, 0.185), vec3(1.0, 0.357, 0.118), uEnd * (0.35 + 0.65 * vRnd));
        vec3 c = lightBlock(base * (0.82 + vRnd * 0.3), n) + (0.1 + base) * glow(vAt, n);
        float ember = step(0.993, vRnd) * (0.6 + 0.4 * sin(uTime * 1.6 + vRnd * 900.0));
        c = mix(c, vec3(1.0, 0.357, 0.118) * (0.75 + 0.35 * n.y), ember);
        c *= mix(0.35, 1.0, smoothstep(0.55, 1.0, vTop));
        gl_FragColor = vec4(fog(c, distance(vAt.xz, uEye.xz)), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** Loose blocks that drift through the valley and give the flight its speed. */
export function buildDrift(shared: Record<string, THREE.IUniform>, count: number) {
  const seeds = new Float32Array(count * 4).map(() => Math.random());
  const geometry = instanced(count, true);
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; varying vec3 vNormal, vAt; varying float vRnd; ${common} ${turnBlock}
      void main() {
        const float span = 44.0;
        float z = uEye.z + 4.0 - mod(aSeed.x * span + uEye.z + uTime * 0.25 * aSeed.w, span);
        float side = aSeed.y * 2.0 - 1.0;
        vec3 at = vec3(sin(z * 0.055) * 3.2 + side * 9.0, 0.7 + pow(aSeed.z, 1.6) * 6.0, z);
        // Keep the middle of the valley clear for the devices and the text.
        at.y += (1.0 - smoothstep(0.2, 0.5, abs(side))) * 3.2;
        at.y += sin(uTime * 0.6 + aSeed.w * 40.0) * 0.16;
        mat3 spin = turnBlock(uTime * (0.2 + aSeed.w * 0.5) + aSeed.x * 20.0);
        vRnd = aSeed.w; vNormal = spin * normal;
        vAt = at + spin * position * (0.05 + aSeed.w * aSeed.w * 0.26);
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal, vAt; varying float vRnd; ${common} ${lightBlock}
      void main() {
        vec3 n = normalize(vNormal), base = vRnd > 0.86 ? vec3(1.0, 0.357, 0.118) : vec3(0.3, 0.325, 0.35);
        gl_FragColor = vec4(fog(lightBlock(base, n) + base * glow(vAt, n) * 1.4, distance(vAt.xz, uEye.xz)), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
