import * as THREE from 'three';
import { AR_REACH, buildAr } from '../ar';
import type { View } from './shared';

/** The augmented reality scene on its own. The visitor's pointer moves the phone. */
export function arView(element: HTMLElement, wake: () => void): View {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 60), ar = buildAr(wake);
  const key = new THREE.DirectionalLight('#fff3e2', 3.4), rim = new THREE.DirectionalLight('#bcd6ff', 3);
  key.position.set(-4, 6, 6);
  rim.position.set(5, 3, -4);
  scene.add(ar.group, key, rim, new THREE.HemisphereLight('#dfe8ee', '#30363c', 1.7));
  const pointer = new THREE.Vector2(), eased = new THREE.Vector2(), target = element.closest('a') ?? element;
  target.addEventListener('pointermove', (event) => {
    const r = element.getBoundingClientRect();
    pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, ((event.clientY - r.top) / r.height) * 2 - 1);
  }, { passive: true });
  target.addEventListener('pointerleave', () => pointer.set(0, 0));
  let far = 12;
  return {
    element, scene, camera, bleed: 0,
    resize(width, height) {
      camera.aspect = width / height;
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      far = Math.max(1.75 / half, AR_REACH / (half * camera.aspect)) + 1;
      camera.updateProjectionMatrix();
    },
    update(time, dt, still) {
      eased.lerp(pointer, 1 - Math.exp(-dt * 5));
      const t = still ? 0 : time;
      camera.position.set(Math.sin(t * 0.3) * 0.9 - eased.x * 0.6, 1.05 + eased.y * 0.3, far);
      camera.lookAt(0, -0.18, 0);
      camera.updateMatrixWorld();
      ar.update(t, camera, eased.x, eased.y);
      return !still;
    },
  };
}
