import * as THREE from 'three';
import { loadMedia, lookInside } from '../media';
import type { View } from './shared';

/** A sharp picture you can look into. Its parts slide into place like loose blocks when it first appears. */
export function windowView(element: HTMLElement, wake: () => void): View {
  const { name = '', moving, autoplay, focus = '50' } = element.dataset;
  const file = loadMedia(name, moving !== undefined, wake);
  const uniforms = {
    uMap: file.map, uLook: { value: new THREE.Vector2() }, uCrop: { value: new THREE.Vector2(1, 1) }, uShift: { value: new THREE.Vector2(0.5, 0.5) },
    uGrid: { value: new THREE.Vector2(12, 7) }, uIn: { value: 0 }, uZoom: { value: 0 },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthTest: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec2 uLook, uCrop, uShift, uGrid; uniform float uIn, uZoom; varying vec2 vUv; ${lookInside}
      float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      void main() {
        vec2 cell = floor(vUv * uGrid), inside = fract(vUv * uGrid) - 0.5; float rnd = hash(cell + 1.0);
        float t = clamp(uIn * 2.0 - cell.x / uGrid.x * 0.6 - rnd * 0.4, 0.0, 1.0), rest = pow(1.0 - t, 3.0);
        vec2 p = vUv + (inside / uGrid) * rest * (0.6 + rnd) + vec2(rnd - 0.5, hash(cell + 7.0) - 0.5) * rest * 0.22;
        p = (p - 0.5) * (1.0 - uZoom * 0.05) * uCrop + uShift;
        vec3 c = lookInside(uMap, p, uLook * (1.0 + uZoom * 0.4));
        float seam = smoothstep(0.5, 0.42, max(abs(inside.x), abs(inside.y)));
        c *= mix(1.0, 0.35 + 0.5 * rnd + 0.15 * seam, rest) * mix(1.0, seam, smoothstep(0.02, 0.4, rest));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene(), pointer = new THREE.Vector2(), aim = new THREE.Vector2();
  scene.add(mesh);
  let over = false;
  const target = element.closest('a') ?? element;
  const enter = (on: boolean) => () => { over = on; if (!on) pointer.set(0, 0); wake(); };
  target.addEventListener('pointerenter', enter(true));
  target.addEventListener('pointerleave', enter(false));
  target.addEventListener('focus', enter(true));
  target.addEventListener('blur', enter(false));
  target.addEventListener('pointermove', (event) => {
    const r = element.getBoundingClientRect();
    pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, ((event.clientY - r.top) / r.height) * 2 - 1);
    wake();
  }, { passive: true });

  return {
    element, scene, camera: new THREE.PerspectiveCamera(), bleed: 0, picture: file.loaded,
    resize(width, height) {
      const box = width / height, picture = 16 / 9, wide = picture > box, { uCrop, uShift, uGrid } = uniforms;
      uCrop.value.set(wide ? box / picture : 1, wide ? 1 : picture / box);
      uShift.value.set(THREE.MathUtils.lerp(uCrop.value.x / 2, 1 - uCrop.value.x / 2, Number(focus) / 100), 0.5);
      uGrid.value.set(Math.round(width / 72), Math.round(height / 72));
    },
    update(_time, dt, still) {
      if (!file.ready) return false;
      const playing = !still && (over || autoplay !== undefined);
      file.play(playing);
      uniforms.uIn.value = still ? 1 : Math.min(1, uniforms.uIn.value + dt * 0.85);
      const r = element.getBoundingClientRect(), pass = still ? 0 : THREE.MathUtils.clamp((r.top + r.height / 2) / innerHeight - 0.5, -0.8, 0.8);
      aim.set(-pointer.x * 0.055, pointer.y * 0.04 + pass * 0.07);
      if (still) aim.set(0, 0);
      const ease = still ? 1 : 1 - Math.exp(-dt * 6), look = uniforms.uLook.value;
      look.lerp(aim, ease);
      uniforms.uZoom.value += ((over && !still ? 1 : 0) - uniforms.uZoom.value) * ease;
      return uniforms.uIn.value < 1 || look.distanceTo(aim) > 0.0004 || Math.abs((over ? 1 : 0) - uniforms.uZoom.value) > 0.005 || (playing && moving !== undefined);
    },
  };
}
