import * as THREE from 'three';

/** Same light on every block on the site: a key from the upper left, soft sky, and a touch of its own glow. */
export const lightBlock = /* glsl */ `
  vec3 lightBlock(vec3 colour, vec3 n) {
    float key = max(dot(n, normalize(vec3(-0.45, 0.72, 0.62))), 0.0);
    float front = smoothstep(0.5, 1.0, n.z);
    vec3 c = colour * (0.34 + 0.62 * key + 0.16 * (0.5 + 0.5 * n.y) + 0.24 * front);
    return mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.15);
  }`;

export const turnBlock = /* glsl */ `
  mat3 turnBlock(float a) { float c = cos(a), s = sin(a); return mat3(c, s * 0.6, s * 0.8, -s * 0.6, c, 0.0, -s * 0.8, 0.0, c); }`;

/** A unit cube without its back face, which is never seen. */
export function cube(withBack = false) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const index = Array.from(box.index!.array).slice(0, withBack ? 36 : 30);
  return { position: box.attributes.position, normal: box.attributes.normal, index: new THREE.BufferAttribute(new Uint16Array(index), 1) };
}

export function instanced(count: number, withBack = false) {
  const { position, normal, index } = cube(withBack);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setIndex(index);
  geometry.instanceCount = count;
  return geometry;
}

/** What every 3D view on a page gives the shared renderer. */
export interface View {
  element: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Extra room round the element, as a share of its size, so loose blocks can spill over the edge. */
  bleed: number;
  /** The main picture, once it is ready to draw. */
  picture?: Promise<THREE.Texture>;
  resize(width: number, height: number): void;
  /** Returns true while it still has something to animate. */
  update(time: number, dt: number, still: boolean): boolean;
  /** Told after every drawing how many draw calls it took, and how long the processor worked on it. */
  drawn?(calls: number, ms: number): void;
  /** True while it is slow on purpose, so the page keeps its sharpness. */
  heavy?(): boolean;
}
