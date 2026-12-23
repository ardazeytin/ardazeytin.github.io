import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadMedia } from '../media';
import { buildPhone } from './phone';

/** Things that leave the screen of a phone and stand in front of it. */
export interface Extra { group: THREE.Group; /** Half the width it needs, when it is wider than the phone. */ reach?: number; update(time: number): void }

/** The first steps of a Flying Island level, with its yellow cube rolling along the path. */
function island(): Extra {
  const group = new THREE.Group(), grass = '#2fae4c', side = '#1d7f39';
  const cells: [number, number][] = [[0, 2], [0, 1], [0, 0], [-1, 0], [1, 0], [-1, -1], [0, -1], [1, -1], [2, -1], [-1, -2], [0, -2], [1, -2], [0, -3]];
  const tile = new RoundedBoxGeometry(0.96, 0.9, 0.96, 3, 0.06);
  const faces = [side, side, grass, side, side, side].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
  const plain = new THREE.MeshStandardMaterial({ color: grass, roughness: 0.75 }), top = new THREE.BoxGeometry(0.9, 0.05, 0.9);
  cells.forEach(([x, z], i) => {
    const block = new THREE.Mesh(tile, faces[0]), cap = new THREE.Mesh(top, plain);
    block.position.set(x, -0.45 - (i % 3) * 0.04, z);
    cap.position.set(x, 0.01 - (i % 3) * 0.04, z);
    block.castShadow = block.receiveShadow = cap.receiveShadow = true;
    group.add(block, cap);
  });
  const add = (geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  for (const [x, z, s] of [[2, -1, 1], [-1, -2, 1.25]]) {
    add(new THREE.CylinderGeometry(0.08, 0.1, 1.2 * s, 8), '#6b3a24', x, 0.6 * s, z);
    for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry((0.62 - i * 0.14) * s, 0.7 * s, 7), '#1f5a35', x, (1.1 + i * 0.4) * s, z);
  }
  add(new RoundedBoxGeometry(0.62, 0.62, 0.62, 3, 0.05), '#e5353c', 1, 0.33, -2);
  const coins = [[-1, 0], [1, 0], [0, -3]].map(([x, z]) => add(new THREE.BoxGeometry(0.22, 0.22, 0.22), '#ffb020', x, 0.4, z));
  const hero = add(new RoundedBoxGeometry(0.66, 0.66, 0.66, 3, 0.05), '#ffa51f', 0, 0.34, 2);
  const walk = [[0, 2], [0, 1], [0, 0], [-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [0, 0], [0, 1]];
  return { group, update(time) {
    const t = (time * 1.1) % walk.length, i = Math.floor(t), e = THREE.MathUtils.smoothstep(t - i, 0.25, 0.95);
    const [ax, az] = walk[i], [bx, bz] = walk[(i + 1) % walk.length];
    hero.position.set(THREE.MathUtils.lerp(ax, bx, e), 0.36 + Math.sin(e * Math.PI) * 0.45, THREE.MathUtils.lerp(az, bz, e));
    hero.rotation.set((bz - az) * e * Math.PI / 2, 0, -(bx - ax) * e * Math.PI / 2);
    coins.forEach((coin, k) => { coin.rotation.set(0.6, time * 2 + k, 0.6); });
  } };
}

/** Planets of Gravity, with the blue ship circling one of them. */
function planets(): Extra {
  const group = new THREE.Group();
  const haze = new THREE.CanvasTexture((() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!, fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, 'rgba(255,255,255,.75)'); fill.addColorStop(0.35, 'rgba(255,255,255,.22)'); fill.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fill; g.fillRect(0, 0, 128, 128);
    return c;
  })());
  const ball = (color: string, r: number, x: number, y: number, z: number, glow = 5) => {
    const node = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.75, roughness: 0.5 }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haze, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    halo.scale.setScalar(r * glow);
    node.add(body, halo);
    node.position.set(x, y, z);
    group.add(node);
    return node;
  };
  const sun = ball('#ff8a1e', 0.42, 0.95, -1.15, 0.7, 6);
  const red = ball('#ff2348', 0.3, -0.95, 0.75, 0.9), far = ball('#ff2348', 0.17, 1.15, 1.35, 0.35);
  const stars = [[-1.2, -0.5, 0.6], [0.5, 0.2, 1], [1.35, 0.3, 0.7], [-0.4, 1.7, 0.5]].map(([x, y, z]) => ball('#ffe11e', 0.07, x, y, z, 7));
  const ship = ball('#3d5bff', 0.09, 0, 0, 0, 8);
  return { group, update(time) {
    ship.position.set(red.position.x + Math.cos(time * 1.8) * 0.62, red.position.y + Math.sin(time * 1.8) * 0.56, 0.9 + Math.sin(time * 1.8) * 0.3);
    red.position.y = 0.75 + Math.sin(time * 0.7) * 0.1;
    far.position.y = 1.35 + Math.sin(time * 0.6 + 2) * 0.08;
    sun.scale.setScalar(1 + Math.sin(time * 2) * 0.03);
    stars.forEach((star, i) => star.scale.setScalar(0.85 + Math.sin(time * 2.4 + i * 1.7) * 0.25));
  } };
}

/** Two more phones fanned out behind the first, each with another game. */
function fan(changed: () => void): Extra {
  const group = new THREE.Group();
  const phones = [['game-shuffle', -1], ['game-coach', 1]].map(([name, side]) => {
    const phone = buildPhone(loadMedia(name as string, false, changed).map);
    phone.scale.setScalar(0.86);
    group.add(phone);
    return { phone, side: side as number };
  });
  return { group, reach: 2.8, update(time) {
    phones.forEach(({ phone, side }) => {
      phone.position.set(side * 1.42, -0.12 + Math.sin(time * 0.8 + side) * 0.07, -0.75);
      phone.rotation.set(0, side * -0.12, side * -0.13 + Math.sin(time * 0.6 + side * 2) * 0.015);
    });
  } };
}

export function buildExtra(name: string, changed: () => void): Extra | undefined {
  if (name === 'games') return fan(changed);
  if (name === 'gravity') return planets();
  if (name !== 'island') return undefined;
  const extra = island();
  extra.group.scale.setScalar(0.36);
  extra.group.position.set(0.25, -1.45, 1.15);
  extra.group.rotation.set(0.28, -0.5, 0);
  return extra;
}
