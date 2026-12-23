import * as THREE from 'three';
import { buildPhone, PHONE_H, PHONE_W } from './journey/phone';

/** Augmented reality, shown as it works: ruins stand on a stone floor, and only the screen of the phone in front
    of them shows what once stood there. Outside the screen it is no more than faint lines of light. */
export interface ArScene { group: THREE.Group; /** Call when the group and camera are in place. `x` and `y` run from -1 to 1 and move the phone. */ update(time: number, camera: THREE.Camera, x: number, y: number): void }

/** Half the width of the scene, and the height of its middle above the floor. */
export const AR_REACH = 2.95;
const FLOOR = -1.35, TALL = 1.86, PLACES = [-2.3, -1.15, 0, 1.15, 2.3], LEFT = [0.55, 1.3, 0.2, 0.75, 1.5];

const noise = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** A fluted column. A broken one ends in a slanted, uneven top. */
function shaft(height: number, radius: number, broken: number) {
  const around = 64, up = 5, position: number[] = [], index: number[] = [];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2, k = j / up, r = radius * (1 - 0.14 * k * height / TALL) * (1 - 0.07 * Math.abs(Math.sin(a * 8)));
    const chip = broken && k * k * k * (Math.sin(a + broken) * 0.13 + (noise(Math.floor((i % around) / 5) + broken * 7) - 0.5) * 0.12);
    position.push(Math.cos(a) * r, k * height + chip, Math.sin(a) * r);
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  const top = up * (around + 1), middle = position.length / 3;
  position.push(0, height - 0.03, 0);
  for (let i = 0; i < around; i++) index.push(middle, top + i + 1, top + i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The front and back of the officer, one unit tall. Made once, however many scenes a page has. */
let shape: Promise<THREE.BufferGeometry[]> | undefined;
const officerShape = () => shape ??= new Promise((resolve) => {
  const depth = new Image();
  depth.onload = () => {
    const c = document.createElement('canvas');
    c.width = depth.width; c.height = depth.height;
    const pen = c.getContext('2d', { willReadFrequently: true })!;
    pen.drawImage(depth, 0, 0);
    const { data } = pen.getImageData(0, 0, c.width, c.height);
    resolve([0.14, -0.08].map((thick) => {
      const body = new THREE.PlaneGeometry(560 / 1359, 1, 56, 130), at = body.attributes.position, uv = body.attributes.uv;
      for (let i = 0; i < at.count; i++) {
        const x = Math.min(c.width - 1, Math.round(uv.getX(i) * c.width)), y = Math.min(c.height - 1, Math.round((1 - uv.getY(i)) * c.height));
        at.setZ(i, (data[(y * c.width + x) * 4] / 255) * thick);
      }
      body.computeVertexNormals();
      return body;
    }));
  };
  depth.src = '/media/window/soldier-depth.png';
});

export function buildAr(changed: () => void): ArScene {
  const group = new THREE.Group();
  const lens = { uLens: { value: new THREE.Matrix4() }, uEyeAt: { value: new THREE.Vector3() }, uScan: { value: 0 } };

  function clip(shader: THREE.WebGLProgramParametersWithUniforms, ghost: boolean) {
    Object.assign(shader.uniforms, lens);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom; varying vec3 vOwn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = (modelMatrix * vec4(position, 1.0)).xyz; vOwn = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom; varying vec3 vOwn; uniform mat4 uLens; uniform vec3 uEyeAt; uniform float uScan;')
      .replace('#include <dithering_fragment>', /* glsl */ `#include <dithering_fragment>
        vec3 at = (uLens * vec4(vRoom, 1.0)).xyz;
        vec2 glass = mix(uEyeAt, at, uEyeAt.z / max(uEyeAt.z - at.z, 0.001)).xy;
        vec2 q = abs(glass) - vec2(${(PHONE_W / 2).toFixed(3)}, ${(PHONE_H / 2).toFixed(3)}) + 0.24;
        if (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) > 0.24) {
          float line = abs(fract(vOwn.y * 11.0 - uScan) - 0.5);
          if (${ghost ? 'line > 0.07' : 'true'}) discard;
          gl_FragColor = vec4(0.62, 0.235, 0.09, 1.0);
        }`);
  }
  /** A material that is only solid where the phone's screen covers it. */
  function seen(options: THREE.MeshStandardMaterialParameters, ghost = true) {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.62, ...options });
    material.onBeforeCompile = (shader) => clip(shader, ghost);
    // Both kinds share their code, so each needs its own name for the shader.
    material.customProgramCacheKey = () => `seen-${ghost}`;
    return material;
  }
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y + FLOOR, z);
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
    return mesh;
  };

  // Today: worn paving, and what is left of a row of columns.
  const stone = new THREE.MeshStandardMaterial({ color: '#8b949a', roughness: 0.95, side: THREE.DoubleSide });
  const slabs: THREE.Matrix4[] = [], size = 0.42;
  for (let i = -8; i <= 8; i++) for (let j = -4; j <= 4; j++) {
    const x = i * size, z = j * size, edge = (x / 3.2) ** 2 + (z / 1.65) ** 2, id = i * 31 + j * 17;
    if (edge > 1.05 || (edge > 0.72 && noise(id) > 0.72)) continue;
    const drop = noise(id + 3) * 0.05 + Math.max(0, edge - 0.7) * 0.35 * noise(id + 9);
    slabs.push(new THREE.Matrix4().compose(new THREE.Vector3(x, FLOOR - 0.13 - drop, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((noise(id + 5) - 0.5) * 0.05, 0, (noise(id + 6) - 0.5) * 0.05)), new THREE.Vector3(size * 0.96, 0.26, size * 0.96)));
  }
  const paving = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), slabs.length);
  slabs.forEach((slab, i) => { paving.setMatrixAt(i, slab); paving.setColorAt(i, new THREE.Color('#6b747b').multiplyScalar(0.8 + noise(i + 40) * 0.45)); });
  paving.receiveShadow = true;
  group.add(paving);
  const BACK = -0.62, foot = new THREE.BoxGeometry(0.56, 0.12, 0.56);
  PLACES.forEach((x, i) => { put(foot, stone, x, 0.06, BACK); put(shaft(LEFT[i], 0.2, i + 1), stone, x, 0.12, BACK); });
  // A fallen drum in front.
  const drum = put(shaft(0.5, 0.2, 0), stone, -1.75, 0.2, 0.55);
  drum.rotation.set(0.05, 0.5, Math.PI / 2);

  // Then: the whole colonnade, painted as such buildings were, and the officer.
  const marble = seen({ color: '#f3e6cd', side: THREE.DoubleSide, emissive: '#5a3a1c', emissiveIntensity: 0.35 }), red = seen({ color: '#b3341f', emissive: '#40100a', emissiveIntensity: 0.6 }), gold = seen({ color: '#e0a440', metalness: 0.35, roughness: 0.4, emissive: '#6a3d08', emissiveIntensity: 0.55 });
  const blue = seen({ color: '#24508f', emissive: '#0a1c3a', emissiveIntensity: 0.6 });
  const base = new THREE.TorusGeometry(0.235, 0.05, 10, 40).rotateX(Math.PI / 2), capital = new THREE.CylinderGeometry(0.3, 0.17, 0.2, 32), slab = new THREE.BoxGeometry(0.62, 0.08, 0.62), whole = shaft(TALL - 0.32, 0.207, 0);
  PLACES.forEach((x) => {
    put(whole, marble, x, 0.12, BACK); put(base, marble, x, 0.16, BACK); put(capital, gold, x, TALL - 0.12, BACK); put(slab, marble, x, TALL + 0.02, BACK);
  });
  put(new THREE.BoxGeometry(5.3, 0.16, 0.62), marble, 0, TALL + 0.14, BACK);
  put(new THREE.BoxGeometry(5.3, 0.2, 0.58), blue, 0, TALL + 0.32, BACK);
  for (let i = 0; i < 17; i++) put(new THREE.BoxGeometry(0.13, 0.2, 0.06), gold, -2.48 + i * 0.31, TALL + 0.32, BACK + 0.29, false);
  put(new THREE.BoxGeometry(5.5, 0.09, 0.72), marble, 0, TALL + 0.46, BACK);
  // Hangings between the columns move a little in the wind.
  const cloth = new THREE.PlaneGeometry(0.7, 1.25, 14, 8), rest = Float32Array.from(cloth.attributes.position.array);
  red.side = THREE.DoubleSide;
  [-1.72, 1.72].forEach((x) => put(cloth, red, x, 1.35, BACK - 0.05));
  const fires = [-0.5, 1.85].map((x) => {
    put(new THREE.CylinderGeometry(0.2, 0.1, 0.16, 20), gold, x, 0.72, 0.15); put(new THREE.CylinderGeometry(0.035, 0.05, 0.66, 10), gold, x, 0.33, 0.15);
    return [0.13, 0.08].map((r, k) => put(new THREE.ConeGeometry(r, 0.42 - k * 0.1, 10).translate(0, 0.2 - k * 0.05, 0), seen({ color: '#000000', emissive: k ? '#ffe08a' : '#ff7a1a', emissiveIntensity: 1.5 }), x, 0.78, 0.15 + k * 0.08, false));
  });

  // An evening sky, only in the phone.
  const sky = new THREE.PlaneGeometry(9, 5, 1, 12), tones: number[] = [], low = new THREE.Color('#ffc07a'), high = new THREE.Color('#5b86b8'), tone = new THREE.Color();
  for (let i = 0; i < sky.attributes.position.count; i++) { tone.lerpColors(low, high, THREE.MathUtils.smoothstep(sky.attributes.position.getY(i), -1.6, 1.5)); tones.push(tone.r, tone.g, tone.b); }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  const air = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  air.onBeforeCompile = (shader) => clip(shader, false);
  put(sky, air, 0, 1.35, -1.9, false);

  // The officer comes from the 2021 picture of Dreal. Its depth map gives him a solid front and back.
  const HEIGHT = 1.7, officer = new THREE.Group();
  officer.position.set(0.6, FLOOR + HEIGHT / 2 - 0.045, 0.2);
  group.add(officer);
  const map = new THREE.TextureLoader().load('/media/window/soldier.webp', changed);
  map.colorSpace = THREE.SRGBColorSpace;
  const skin = { map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 1.5, alphaTest: 0.5, roughness: 0.75, color: '#ffffff' } as const;
  void officerShape().then((sides) => {
    sides.forEach((body, i) => {
      const mesh = new THREE.Mesh(body, seen({ ...skin, side: i ? THREE.BackSide : THREE.FrontSide }));
      mesh.scale.setScalar(HEIGHT);
      mesh.castShadow = !i;
      officer.add(mesh);
    });
    changed();
  });

  // The mark on the floor where he was placed.
  const rings = [0, 1].map(() => {
    const mesh = put(new THREE.RingGeometry(0.43, 0.46, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5b1e', transparent: true, depthWrite: false, toneMapped: false }), 0.6, 0.03, 0.2, false);
    return mesh as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  });

  const phone = buildPhone(undefined);
  phone.scale.setScalar(0.92);
  group.add(phone);

  return { group, update(time, camera, x, y) {
    phone.position.set(0.42 + Math.sin(time * 0.5) * 0.95 + x * 1.15, Math.sin(time * 0.8) * 0.05 - 0.1 - y * 0.25, 1.55);
    phone.rotation.set(-0.02 + y * 0.06, Math.sin(time * 0.5) * 0.07 + x * 0.1, Math.PI / 2 + Math.sin(time * 0.7) * 0.02);
    officer.rotation.y = Math.sin(time * 0.6) * 0.16 - 0.05;
    lens.uScan.value = time * 0.25;
    const wave = cloth.attributes.position;
    for (let i = 0; i < wave.count; i++) wave.setZ(i, Math.sin(rest[i * 3] * 7 + rest[i * 3 + 1] * 2 + time * 1.6) * 0.045 * (0.75 - rest[i * 3 + 1]));
    wave.needsUpdate = true;
    fires.forEach((fire, i) => fire.forEach((flame, k) => { flame.scale.set(1, 1 + Math.sin(time * 9 + i * 2 + k) * 0.14 + Math.sin(time * 5.3 + k * 3) * 0.1, 1); flame.rotation.z = Math.sin(time * 4 + i + k) * 0.08; }));
    rings.forEach((mesh, i) => { const t = (time * 0.35 + i * 0.5 + 0.3) % 1; mesh.scale.setScalar(0.6 + t * 0.9); mesh.material.opacity = Math.sin(t * Math.PI) * 0.95; });
    phone.updateWorldMatrix(true, false);
    lens.uLens.value.copy(phone.matrixWorld).invert();
    lens.uEyeAt.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(lens.uLens.value);
  } };
}
