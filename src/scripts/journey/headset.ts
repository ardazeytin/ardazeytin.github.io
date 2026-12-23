import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const LENS_X = 0.74;
export const LENS_R = 0.56;
export const LENS_Z = 0.1;

interface Ring { z: number; w: number; h: number; notch?: number }
const SEGMENTS = 120;
/** How far the sides wrap back around the face. */
const WRAP = 0.15;

/** One closed outline: a superellipse, with an optional notch for the nose. */
function outline({ z, w, h, notch = 0 }: Ring) {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const a = (i / SEGMENTS) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a), power = 2 / 3.6;
    const x = Math.sign(c) * Math.abs(c) ** power * w;
    let y = Math.sign(s) * Math.abs(s) ** power * h;
    if (s < 0) y += notch * Math.exp(-((x / 0.36) ** 2));
    points.push(new THREE.Vector3(x, y, z + WRAP * x * x));
  }
  return points;
}

/** Skins a surface over a list of outlines. */
function loft(rings: Ring[], cap: boolean) {
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  rings.forEach((ring, r) => outline(ring).forEach((p, i) => {
    position.push(p.x, p.y, p.z);
    uv.push((i / SEGMENTS) * 24, r * 1.2);
  }));
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < SEGMENTS; i++) {
      const j = (i + 1) % SEGMENTS, a = r * SEGMENTS + i, b = r * SEGMENTS + j;
      index.push(a, b, a + SEGMENTS, b, b + SEGMENTS, a + SEGMENTS);
    }
  }
  if (cap) {
    const centre = position.length / 3;
    position.push(0, 0, rings[0].z);
    uv.push(0, 0);
    for (let i = 0; i < SEGMENTS; i++) index.push(centre, (i + 1) % SEGMENTS, i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Rounded profile between two sizes, so edges catch the light instead of ending in a crease. */
function curve(from: Ring, to: Ring, steps: number, ease: (t: number) => number): Ring[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, e = ease(t);
    return {
      z: THREE.MathUtils.lerp(from.z, to.z, t),
      w: THREE.MathUtils.lerp(from.w, to.w, e),
      h: THREE.MathUtils.lerp(from.h, to.h, e),
      notch: THREE.MathUtils.lerp(from.notch ?? 0, to.notch ?? 0, e),
    };
  });
}

function knit(scale: number) {
  const size = 128, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#777';
  g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      g.fillStyle = (x + y) % 16 ? '#aaa' : '#555';
      g.beginPath();
      g.ellipse(x + 4, y + 4, 3.4, 2.2, (x + y) % 16 ? 0.7 : -0.7, 0, 7);
      g.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.setScalar(scale);
  texture.anisotropy = 4;
  return texture;
}

const lensVertex = /* glsl */ `
  varying vec2 vUv; varying vec3 vN, vV;
  void main() {
    vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz);
    gl_Position = projectionMatrix * p;
  }`;
const lensFragment = /* glsl */ `
  uniform sampler2D uFrom, uTo; uniform float uMix, uEye; varying vec2 vUv; varying vec3 vN, vV;
  vec3 see(sampler2D map, vec2 p, float r2) {
    float bend = 0.72 + 0.2 * r2; vec2 s = vec2(0.27, 0.32);
    vec2 c = vec2(0.5 + uEye * 0.012, 0.667) + vV.xy * vec2(-0.05, -0.03);
    return vec3(texture2D(map, c + p * s * (bend + 0.03 * r2)).r, texture2D(map, c + p * s * bend).g, texture2D(map, c + p * s * (bend - 0.03 * r2)).b);
  }
  void main() {
    vec2 p = vUv * 2.0 - 1.0; float r2 = dot(p, p);
    vec3 c = mix(see(uFrom, p, r2), see(uTo, p, r2), smoothstep(0.35, 0.65, uMix));
    c *= 1.0 - smoothstep(0.35, 1.0, r2) * 0.8;
    c *= 1.0 + 0.05 * sin(sqrt(r2) * 190.0);
    float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
    c = c * 1.35 + vec3(0.62, 0.5, 0.95) * rim * 0.4;
    c += smoothstep(0.24, 0.0, length((p - vec2(-0.42, 0.55)) * vec2(1.0, 1.8))) * 0.35;
    gl_FragColor = vec4(c, 1.0);
  }`;

export interface LensUniforms { uFrom: THREE.IUniform; uTo: THREE.IUniform; uMix: THREE.IUniform }

/** An original standalone headset, seen from the wearer's side. Lenses face +z. */
export function buildHeadset(uniforms: LensUniforms) {
  const group = new THREE.Group();
  const weave = knit(1);
  const shell = new THREE.MeshPhysicalMaterial({ color: '#f3f4f3', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const trim = new THREE.MeshPhysicalMaterial({ color: '#15171a', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
  const fabric = new THREE.MeshPhysicalMaterial({ color: '#0f1113', roughness: 1, bumpMap: weave, bumpScale: 1.4, sheen: 0.12, sheenRoughness: 0.6, sheenColor: '#aab4bd', side: THREE.DoubleSide });
  const cavity = new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.8, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ color: '#9aa1a6', roughness: 0.28, metalness: 1 });
  const strapFabric = fabric.clone();
  strapFabric.color.set('#c9cdcf');

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const round = (t: number) => Math.sqrt(1 - (1 - t) ** 2);
  const ease = (t: number) => t * t * (3 - 2 * t);
  // Glossy visor, then the white body, separated by a fine seam.
  add(loft([...curve({ z: -1.34, w: 1.35, h: 0.52 }, { z: -1.02, w: 1.86, h: 0.98 }, 14, round)], true), trim);
  add(loft([{ z: -1.03, w: 1.8, h: 0.92 }, ...curve({ z: -1.0, w: 1.86, h: 0.98 }, { z: -0.92, w: 1.93, h: 1.05 }, 6, round), { z: -0.7, w: 1.95, h: 1.07 }, { z: -0.48, w: 1.94, h: 1.06 }, ...curve({ z: -0.4, w: 1.93, h: 1.05 }, { z: -0.26, w: 1.7, h: 0.9, notch: 0.12 }, 8, (t) => 1 - Math.sqrt(1 - t * t))], false), shell);
  // Soft face cushion: out, over the top, and back into the cavity.
  add(loft([
    ...curve({ z: -0.34, w: 1.68, h: 0.88, notch: 0.14 }, { z: 0.12, w: 1.78, h: 0.97, notch: 0.34 }, 8, ease),
    ...curve({ z: 0.16, w: 1.78, h: 0.97, notch: 0.36 }, { z: 0.27, w: 1.66, h: 0.86, notch: 0.4 }, 7, (t) => 1 - Math.sqrt(1 - t * t)),
    ...curve({ z: 0.27, w: 1.64, h: 0.84, notch: 0.4 }, { z: 0.12, w: 1.52, h: 0.73, notch: 0.36 }, 6, round),
    { z: -0.2, w: 1.48, h: 0.7, notch: 0.3 },
  ], false), fabric);
  // Back wall of the cavity.
  add(loft([{ z: -0.16, w: 0.02, h: 0.02 }, { z: -0.16, w: 0.8, h: 0.36, notch: 0.1 }, { z: -0.2, w: 1.54, h: 0.74, notch: 0.3 }], false), cavity);

  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * LENS_X, 0.06, 0);
    group.add(eye);
    const profile = [[LENS_R + 0.13, -0.3], [LENS_R + 0.12, -0.05], [LENS_R + 0.1, 0.04], [LENS_R + 0.06, 0.085], [LENS_R + 0.015, 0.09], [LENS_R, 0.06]].map(([x, y]) => new THREE.Vector2(x, y));
    add(new THREE.LatheGeometry(profile, 80), trim, eye).rotation.x = Math.PI / 2;
    const ring = add(new THREE.TorusGeometry(LENS_R + 0.075, 0.009, 10, 90), metal, eye);
    ring.position.z = 0.085;
    const dome = new THREE.CircleGeometry(LENS_R, 80);
    const material = new THREE.ShaderMaterial({ vertexShader: lensVertex, fragmentShader: lensFragment, uniforms: { ...uniforms, uEye: { value: side } } });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(1.1, 64, 24, 0, Math.PI * 2, 0, Math.asin(LENS_R / 1.1)), material);
    // The dome borrows flat circle coordinates for its picture.
    const p = lens.geometry.attributes.position, uv = lens.geometry.attributes.uv;
    lens.geometry.rotateX(Math.PI / 2);
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / LENS_R / 2 + 0.5, p.getY(i) / LENS_R / 2 + 0.5);
    lens.geometry.computeVertexNormals();
    lens.position.z = LENS_Z - 1.1 + 0.02;
    dome.dispose();
    eye.add(lens);

    // Speaker arm, pivot and volume keys.
    const arm = new THREE.Group();
    arm.position.set(side * 1.97, 0.12, 0.35);
    arm.rotation.y = side * -0.16;
    group.add(arm);
    add(new RoundedBoxGeometry(0.17, 0.44, 1.9, 6, 0.08), shell, arm).position.z = 0.28;
    const pivot = add(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 48), trim, arm);
    pivot.rotation.z = Math.PI / 2;
    pivot.position.set(side * 0.09, 0, -0.3);
    const cap = add(new THREE.TorusGeometry(0.15, 0.012, 8, 48), metal, arm);
    cap.rotation.y = Math.PI / 2;
    cap.position.set(side * 0.115, 0, -0.3);
    for (let i = 0; i < 6; i++) {
      add(new RoundedBoxGeometry(0.02, 0.018, 0.26, 2, 0.008), trim, arm).position.set(side * 0.085, 0.09 - i * 0.036, 0.95);
    }
  }

  // Strap: a flat woven band round the back of the head, plus one over the top.
  const band = (points: THREE.Vector3[], width: number, up: THREE.Vector3) => {
    const path = new THREE.CatmullRomCurve3(points), steps = 90;
    const position: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const at = path.getPoint(i / steps), along = path.getTangent(i / steps);
      const across = up.clone().addScaledVector(along, -up.dot(along)).normalize(), out = along.clone().cross(across).normalize();
      [[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([u, v], k) => {
        const q = at.clone().addScaledVector(across, (u * width) / 2).addScaledVector(out, v * 0.03);
        position.push(q.x, q.y, q.z);
        uv.push([0, 1.6, 1.7, 3.3, 3.4][k], i * 0.28);
      });
      if (i < steps) for (let k = 0; k < 4; k++) { const a = i * 5 + k; index.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    strapFabric.side = THREE.DoubleSide;
    return add(geometry, strapFabric);
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  band([v(-1.84, 0.12, 1.5), v(-1.72, 0.1, 2.5), v(-1.05, 0.02, 3.45), v(0, -0.02, 3.75), v(1.05, 0.02, 3.45), v(1.72, 0.1, 2.5), v(1.84, 0.12, 1.5)], 0.36, v(0, 1, 0));
  band([v(0, 1.02, -0.62), v(0, 1.55, 0.2), v(0, 1.82, 1.4), v(0, 1.35, 2.8), v(0, 0.12, 3.74)], 0.34, v(1, 0, 0));

  return group;
}
