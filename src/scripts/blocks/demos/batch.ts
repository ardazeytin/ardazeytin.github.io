import * as THREE from 'three';
import { lightBlock } from '../shared';
import { colourOf, frame, ORANGE, STEEL, type Demo, type Panel } from './kit';

/** The same moving field drawn in two ways, with the real cost of each measured in the visitor's browser. */
export function batch(panel: Panel): Demo {
  const small = Math.min(innerWidth, innerHeight) < 700, across = small ? 32 : 52, deep = small ? 20 : 30, count = across * deep;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 5, 400), box = new THREE.BoxGeometry(0.88, 0.88, 0.88);
  const high = (x: number, z: number, t: number) => Math.sin(x * 0.28 + t * 1.5) * Math.cos(z * 0.31 + t * 0.9) * 2.6;
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLow: { value: colourOf(STEEL) }, uTop: { value: colourOf(ORANGE) }, uHigh: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uHigh; varying float vHigh; varying vec3 vNormal;
      void main() {
        #ifdef USE_INSTANCING
          vec3 at = instanceMatrix[3].xyz;
          float h = sin(at.x * 0.28 + uTime * 1.5) * cos(at.z * 0.31 + uTime * 0.9) * 2.6;
          vec4 place = modelMatrix * vec4(position + at + vec3(0.0, h, 0.0), 1.0);
        #else
          float h = uHigh;
          vec4 place = modelMatrix * vec4(position, 1.0);
        #endif
        vHigh = h; vNormal = normal;
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: /* glsl */ `uniform vec3 uLow, uTop; varying float vHigh; varying vec3 vNormal; ${lightBlock}
      void main() { gl_FragColor = vec4(lightBlock(mix(uLow, uTop, smoothstep(0.1, 1.9, vHigh)), vNormal) * 1.05, 1.0); }`,
  });
  const together = new THREE.InstancedMesh(box, material, count), apart = new THREE.Group();
  together.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const x = (i % across) - across / 2 + 0.5, z = Math.floor(i / across) - deep / 2 + 0.5;
    together.setMatrixAt(i, matrix.makeTranslation(x, 0, z));
    const single = new THREE.Mesh(box, material.clone());
    single.position.set(x, 0, z);
    single.frustumCulled = false;
    apart.add(single);
  }
  scene.add(together, apart);
  let slowWay = false, frames = 0, total = 0, tour = 0;
  function choose(slow: boolean) {
    slowWay = slow;
    apart.visible = slow; together.visible = !slow;
    frames = total = 0;
    panel.buttons.forEach((button) => button.setAttribute('aria-pressed', String((button.dataset.way === 'apart') === slow)));
  }
  panel.buttons.forEach((button) => button.addEventListener('click', () => { tour = 9; choose(button.dataset.way === 'apart'); panel.start(); }));
  choose(false);
  const target = new THREE.Vector3(0, -1.5, 0), from = new THREE.Vector3(0.25, 0.62, 1);
  return {
    scene, camera,
    resize() { frame(camera, target, from, across * 0.6, deep * 0.42); },
    step(time, dt) {
      // First both ways are measured once, then the fast one stays.
      if (dt && tour < 3) { const was = tour; tour += dt; if (was === 0) choose(true); else if (was < 1.5 && tour >= 1.5) choose(false); }
      if (!slowWay) { material.uniforms.uTime.value = time; return; }
      for (const child of apart.children as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]) {
        const h = high(child.position.x, child.position.z, time);
        child.position.y = h;
        child.material.uniforms.uHigh.value = h;
      }
    },
    drawn(calls, ms) {
      // The first frames also prepare the graphics memory, so they do not count.
      if (++frames <= 12) return;
      total += ms;
      const n = frames - 12, way = slowWay ? 'apart' : 'together';
      if (n % 20 === 0) { panel.show(`${way}-calls`, panel.number(calls)); panel.show(`${way}-ms`, `${panel.number(total / n, 2)} ms`); }
      if (n === 240) { frames = 12; total = 0; }
    },
    heavy: () => slowWay,
  };
}
