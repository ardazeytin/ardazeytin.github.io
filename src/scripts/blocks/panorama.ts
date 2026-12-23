import * as THREE from 'three';
import type { View } from './shared';

/** A 360° photograph seen from the inside. Drag, or use the arrow keys, to look around. */
export function panorama(element: HTMLElement, wake: () => void): View {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.1, 20);
  let ready = false, held = false, touched = false;
  const map = new THREE.TextureLoader().load(element.dataset.name!, () => { ready = true; wake(); });
  map.colorSpace = THREE.NoColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const ball = new THREE.SphereGeometry(10, 64, 40);
  ball.scale(-1, 1, 1);
  scene.add(new THREE.Mesh(ball, new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb, 1.0); }',
  })));
  const start = Number(element.dataset.turn ?? 0), tilt = Number(element.dataset.tilt ?? 1.1);
  let yaw = start, pitch = 0, toYaw = start, toPitch = 0, lastX = 0, lastY = 0;
  const limit = () => { toPitch = THREE.MathUtils.clamp(toPitch, -tilt, tilt); };
  element.addEventListener('pointerdown', (event) => {
    held = touched = true;
    lastX = event.clientX; lastY = event.clientY;
    element.setPointerCapture(event.pointerId);
  });
  element.addEventListener('pointermove', (event) => {
    if (!held) return;
    const scale = THREE.MathUtils.degToRad(camera.fov) / element.clientHeight;
    toYaw += (event.clientX - lastX) * scale;
    toPitch += (event.clientY - lastY) * scale;
    lastX = event.clientX; lastY = event.clientY;
    limit();
    wake();
  });
  for (const end of ['pointerup', 'pointercancel']) element.addEventListener(end, () => { held = false; });
  element.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [0.25, 0], ArrowRight: [-0.25, 0], ArrowUp: [0, 0.18], ArrowDown: [0, -0.18] }[event.key];
    if (!step) return;
    event.preventDefault();
    touched = true;
    toYaw += step[0]; toPitch += step[1];
    limit();
    wake();
  });
  return {
    element, scene, camera, bleed: 0,
    resize(width, height) { camera.aspect = width / height; camera.fov = camera.aspect > 1 ? 65 : 80; camera.updateProjectionMatrix(); },
    update(_, dt, still) {
      if (!ready) return false;
      // Turns slowly until the visitor takes over.
      if (!touched && !still) toYaw -= dt * 0.05;
      const ease = still ? 1 : 1 - Math.exp(-dt * 9);
      yaw += (toYaw - yaw) * ease;
      pitch += (toPitch - pitch) * ease;
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      return Math.abs(toYaw - yaw) + Math.abs(toPitch - pitch) > 0.0004 || (!touched && !still);
    },
  };
}
