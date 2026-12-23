import * as THREE from 'three';
import { instanced, lightBlock, type View } from './shared';

/** An odd number, so the camera faces a column and not the gap between two. */
const COLUMNS = 151, ROWS = 34;

const vertexShader = /* glsl */ `
  uniform float uTime, uWidth, uReveal; uniform vec3 uTouch;
  attribute vec3 aCell;
  varying vec3 vNormal; varying float vNear, vHeight;
  void main() {
    float cell = uWidth / ${COLUMNS}.0;
    vec2 p = vec2((aCell.x - 0.5) * uWidth, -aCell.y * ${ROWS}.0 * cell);
    float swell = sin(p.x * 0.9 + uTime * 0.7) * 0.5 + sin(p.y * 1.7 - uTime * 0.9 + p.x * 0.4) * 0.35 + sin((p.x + p.y) * 2.6 + uTime * 1.3) * 0.16;
    vec2 d = p - uTouch.xy;
    float splash = exp(-dot(d, d) * 1.1) * uTouch.z;
    float ring = sin(length(d) * 5.0 - uTime * 5.0) * exp(-length(d) * 0.7) * uTouch.z * 0.22;
    float calm = smoothstep(0.0, 0.35, aCell.y);
    float h = (swell * 0.42 + aCell.z * 0.12) * calm + (splash * 0.9 * (0.5 + aCell.z) + ring) * calm;
    h += smoothstep(0.75, 1.0, aCell.y) * aCell.z * aCell.z * 1.5;
    h *= uReveal;
    vHeight = h; vNear = aCell.y; vNormal = normal;
    vec3 at = position * vec3(cell * mix(1.02, 0.97, calm), 3.0, cell * mix(1.02, 0.97, calm)) + vec3(p.x, h - 1.5, p.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
  }`;
const fragmentShader = /* glsl */ `
  uniform vec3 uColour; varying vec3 vNormal; varying float vNear, vHeight; ${lightBlock}
  void main() {
    vec3 c = lightBlock(uColour, normalize(vNormal)) * (1.12 + vHeight * 0.28);
    // The front row melts into the flat colour of the footer below it.
    gl_FragColor = vec4(mix(uColour, c, smoothstep(0.02, 0.3, vNear)), 1.0);
  }`;

export function sea(element: HTMLElement, wake: () => void): View {
  const count = COLUMNS * ROWS, cells = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) cells.set([((i % COLUMNS) + 0.5) / COLUMNS, Math.floor(i / COLUMNS) / ROWS, Math.random()], i * 3);
  const geometry = instanced(count);
  geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 3));
  const uniforms = { uTime: { value: 0 }, uWidth: { value: 16 }, uReveal: { value: 1 }, uTouch: { value: new THREE.Vector3() }, uColour: { value: new THREE.Color().setStyle('#ff5b1e', THREE.LinearSRGBColorSpace) } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  scene.add(mesh);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const area = element.closest<HTMLElement>('footer') ?? element;
  area.addEventListener('pointermove', (event) => {
    const r = element.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - r.left) / r.width) * 2 - 1, Math.max(-0.9, 1 - ((event.clientY - r.top) / r.height) * 2)), camera);
    if (ray.ray.intersectPlane(plane, hit)) uniforms.uTouch.value.set(hit.x, hit.z, 1);
    wake();
  }, { passive: true });

  return {
    element, scene, camera, bleed: 0,
    resize(width, height) {
      camera.aspect = width / height;
      // Stand so that the first row of blocks lies exactly along the bottom edge.
      const half = THREE.MathUtils.degToRad(camera.fov / 2), pitch = 0.42, up = 3.4;
      camera.position.set(0, up, up / Math.tan(pitch + half));
      camera.rotation.set(-pitch, 0, 0);
      const reach = camera.position.z + 6.5;
      uniforms.uWidth.value = Math.max(8, 2 * Math.tan(half) * camera.aspect * reach * 1.12);
      camera.updateProjectionMatrix();
    },
    update(time, dt, still) {
      if (!still) uniforms.uTime.value = time;
      uniforms.uTouch.value.z *= Math.exp(-dt * 0.9);
      return !still;
    },
  };
}
