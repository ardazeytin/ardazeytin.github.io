import * as THREE from 'three';
import { instanced, lightBlock, turnBlock, type View } from './shared';

const ORANGE = '#ff5b1e', SILVER = '#dfe5e7', STEEL = '#7d888f', DARK = '#2b3136';
type Paint = (x: number, y: number, z: number) => string | null;

const inBox = (x: number, y: number, z: number, cx: number, cy: number, cz: number, w: number, h: number, d: number, r = 0) => {
  const qx = Math.max(Math.abs(x - cx) - w + r, 0), qy = Math.max(Math.abs(y - cy) - h + r, 0), qz = Math.max(Math.abs(z - cz) - d + r, 0);
  return Math.hypot(qx, qy, qz) <= r + 0.001;
};

/** Each sculpture says which colour a point in space has, if any. Units are blocks. */
const models: Record<string, { size: [number, number, number]; paint: Paint }> = {
  headset: {
    size: [23, 14, 30],
    paint(x, y, z) {
      const ring = Math.abs(Math.hypot(x / 18.5, (z + 7) / 21) - 1);
      if (z < 5 && ring < 0.05 && Math.abs(y - 1) < 2.6) return STEEL;
      const arch = Math.abs(Math.hypot((y + 1) / 13, (z + 7) / 20) - 1);
      if (z < 5 && y > 1 && arch < 0.07 && Math.abs(x) < 2.6) return STEEL;
      if (y < -4 && Math.hypot(x / 4.5, (y + 9.5) / 5) < 1) return null;
      if (inBox(x, y, z, 0, 0, 12, 19, 9.5, 7.5, 5)) {
        if (z > 15.5 && inBox(x, y, 12, 0, 0.5, 12, 15.5, 6.5, 5, 4)) {
          for (const side of [-1, 1]) if (Math.hypot(x - side * 10.5, y - 1) < 2.2) return ORANGE;
          return DARK;
        }
        return SILVER;
      }
      return null;
    },
  },
  gauge: {
    size: [24, 16, 7],
    paint(x, y, z) {
      const cy = y + 9, r = Math.hypot(x, cy), a = Math.atan2(cy, -x) / Math.PI;
      if (Math.abs(z) > 5) return null;
      if (r < 4 && Math.abs(z) < 5) return SILVER;
      const na = Math.PI * 0.8, along = -x * Math.cos(na) + cy * Math.sin(na), off = Math.abs(x * Math.sin(na) + cy * Math.cos(na));
      if (z > 0 && z < 4 && along > 0 && along < 16 && off < 1.6 - along * 0.05) return SILVER;
      if (cy >= -0.5 && r > 16.5 && r < 22.5) {
        const step = a * 9;
        if (step % 1 < 0.14) return null;
        const lit = Math.floor(step) / 8;
        if (Math.abs(z) > 1.6 + lit * 3.4) return null;
        return lit < 0.35 ? STEEL : lit < 0.7 ? SILVER : ORANGE;
      }
      return y < -9 && y > -12 && Math.abs(x) < 23 && Math.abs(z) < 4 ? DARK : null;
    },
  },
};

const vertexShader = /* glsl */ `
  uniform float uReveal, uTime; uniform vec3 uTouch;
  attribute vec3 aAt, aColour; attribute float aRnd;
  varying vec3 vColour, vNormal;
  ${turnBlock}
  void main() {
    float t = clamp(uReveal * 1.9 - aRnd * 0.6 - (aAt.y + 20.0) * 0.008, 0.0, 1.0), e = 1.0 - pow(1.0 - t, 3.0);
    vec3 out3 = normalize(aAt + 0.01);
    vec2 screen = (modelMatrix * vec4(aAt, 1.0)).xy;
    float touch = exp(-dot(screen - uTouch.xy, screen - uTouch.xy) * 0.02) * uTouch.z;
    vec3 at = aAt + out3 * ((1.0 - e) * (18.0 + aRnd * 26.0) + touch * (2.0 + aRnd * 7.0));
    at.y += (1.0 - e) * -14.0;
    float busy = (1.0 - e) + touch * 0.6;
    mat3 spin = turnBlock(busy * aRnd * 7.0);
    vColour = aColour;
    vNormal = mat3(modelMatrix) * (spin * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at + spin * (position * 0.96 * smoothstep(0.0, 0.3, t)), 1.0);
  }`;
const fragmentShader = /* glsl */ `
  varying vec3 vColour, vNormal; ${lightBlock}
  void main() { gl_FragColor = vec4(lightBlock(vColour, normalize(vNormal)) * 1.05, 1.0); }`;

export function sculpture(element: HTMLElement, wake: () => void): View {
  const { size: [sx, sy, sz], paint } = models[element.dataset.name ?? 'headset'];
  const at: number[] = [], colours: number[] = [], random: number[] = [], colour = new THREE.Color();
  for (let x = -sx; x <= sx; x++) for (let y = -sy; y <= sy; y++) for (let z = -sz; z <= sz; z++) {
    const c = paint(x, y, z);
    // Only blocks on the surface are drawn.
    if (!c || (paint(x + 1, y, z) && paint(x - 1, y, z) && paint(x, y + 1, z) && paint(x, y - 1, z) && paint(x, y, z + 1) && paint(x, y, z - 1))) continue;
    const shade = 0.93 + Math.random() * 0.1;
    colour.setStyle(c, THREE.LinearSRGBColorSpace);
    at.push(x, y, z);
    colours.push(colour.r * shade, colour.g * shade, colour.b * shade);
    random.push(Math.random());
  }
  const geometry = instanced(random.length, true);
  geometry.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('aColour', new THREE.InstancedBufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute('aRnd', new THREE.InstancedBufferAttribute(new Float32Array(random), 1));
  const uniforms = { uReveal: { value: 0 }, uTime: { value: 0 }, uTouch: { value: new THREE.Vector3() } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 10, 400);
  scene.add(mesh);
  const reach = Math.max(sx, sz) * 1.12;
  let turn = 0, height = 1;
  element.addEventListener('pointermove', (event) => {
    const r = element.getBoundingClientRect(), scale = height / r.height;
    uniforms.uTouch.value.set((event.clientX - r.left - r.width / 2) * scale, -(event.clientY - r.top - r.height / 2) * scale, 1);
    wake();
  }, { passive: true });

  return {
    element, scene, camera, bleed: 0.05,
    resize(width, tall) {
      camera.aspect = width / tall;
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const distance = Math.max((sy * 1.35 + 4) / half, reach / (half * camera.aspect));
      height = 2 * half * distance;
      camera.position.set(0, distance * 0.34, distance * 0.94);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    },
    update(time, dt, still) {
      uniforms.uReveal.value = still ? 1 : Math.min(1, uniforms.uReveal.value + dt * 0.6);
      uniforms.uTouch.value.z *= Math.exp(-dt * 1.6);
      if (!still) turn = Math.sin(time * 0.45) * 0.65;
      mesh.rotation.y = -0.45 + turn;
      return !still;
    },
  };
}
