import * as THREE from 'three';
import { buildExtra } from '../journey/extras';
import { buildPhone } from '../journey/phone';
import { loadMedia } from '../media';
import type { View } from './shared';

/** A phone that runs the project and turns towards the pointer. */
export function handset(element: HTMLElement, wake: () => void): View {
  const { name = '', moving } = element.dataset;
  const file = loadMedia(name, moving !== undefined, wake), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 40);
  const phone = buildPhone(file.map), extra = buildExtra(name, wake), key = new THREE.DirectionalLight('#fff6ec', 4), rim = new THREE.DirectionalLight('#bcd6ff', 5);
  if (extra) phone.add(extra.group);
  key.position.set(-3, 5, 6);
  rim.position.set(5, 2, -2);
  scene.add(phone, key, rim, new THREE.HemisphereLight('#dfe8ee', '#30363c', 2.2));
  const pointer = new THREE.Vector2(), eased = new THREE.Vector2();
  const target = element.closest('a') ?? element;
  target.addEventListener('pointermove', (event) => {
    const r = element.getBoundingClientRect();
    pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, ((event.clientY - r.top) / r.height) * 2 - 1);
  }, { passive: true });
  target.addEventListener('pointerleave', () => pointer.set(0, 0));
  let arrived = 0;
  return {
    element, scene, camera, bleed: 0, picture: file.loaded,
    resize(width, height) {
      camera.aspect = width / height;
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.z = Math.max(2.3 / half, (extra?.reach ?? 1.75) / (half * camera.aspect));
      camera.updateProjectionMatrix();
    },
    update(time, dt, still) {
      if (!file.ready) return false;
      file.play(!still);
      arrived = still ? 1 : Math.min(1, arrived + dt * 0.8);
      eased.lerp(pointer, 1 - Math.exp(-dt * 5));
      const rest = (1 - arrived) ** 3, t = still ? 0 : time;
      phone.rotation.set(0.04 + eased.y * 0.18, -0.34 + Math.sin(t * 0.6) * 0.1 + eased.x * 0.4 - rest * 2.4, 0.05);
      phone.position.y = Math.sin(t * 0.9) * 0.05 - rest * 3;
      extra?.update(t);
      return !still;
    },
  };
}
