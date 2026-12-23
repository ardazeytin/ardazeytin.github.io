import * as THREE from 'three';
import { Blocks, ORANGE, SILVER, SKY, STEEL, type Demo, type Panel } from './kit';

const HIT = -8, FAR = -70, SPEED = 24, BEAT = 0.52;
interface Box { x: number; y: number; z: number; colour: string; from: number }
interface Half { x: number; y: number; z: number; w: number; h: number; colour: string; vx: number; vy: number; spin: number; age: number; tilt: number }

/** What a player sees in a rhythm game: boxes arrive on the beat, and the pointer is the saber. */
export function saber(panel: Panel): Demo {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.5, 120), blocks = new Blocks(900);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ff5b1e', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.frustumCulled = false;
  scene.add(blocks.mesh, glow);
  const aim = new THREE.Vector2(1, 0), tip = new THREE.Vector2(1, 0), before = new THREE.Vector2();
  let boxes: Box[] = [], halves: Half[] = [], next = 0, clock = 0, cut = 0, combo = 0, mine = 0, wideView = 5, last = 1, reach = 1.45;

  function take(event: PointerEvent) {
    const r = panel.stage.getBoundingClientRect(), high = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * -HIT;
    aim.set(((event.clientX - r.left) / r.width * 2 - 1) * high * camera.aspect, -((event.clientY - r.top) / r.height * 2 - 1) * high);
    // A finger hides what it touches, so it may miss by a little more.
    reach = event.pointerType === 'touch' ? 2.1 : 1.45;
    if (!mine) { cut = combo = 0; }
    mine = 8;
  }
  panel.stage.addEventListener('pointermove', take, { passive: true });
  panel.stage.addEventListener('pointerdown', (event) => { take(event); panel.start(); });
  panel.stage.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-2.2, 0], ArrowRight: [2.2, 0], ArrowUp: [0, 1.8], ArrowDown: [0, -1.8] }[event.key];
    if (!step) return;
    event.preventDefault();
    if (!mine) cut = combo = 0;
    mine = 6;
    aim.set(THREE.MathUtils.clamp(aim.x + step[0], -wideView, wideView), THREE.MathUtils.clamp(aim.y + step[1], -3, 3));
    panel.start();
  });
  /** How close the saber came to a box on its way since the last frame, so fast swings count too. */
  const passed = (box: Box) => {
    const wx = tip.x - before.x, wy = tip.y - before.y, k = THREE.MathUtils.clamp(((box.x - before.x) * wx + (box.y - before.y) * wy) / (wx * wx + wy * wy || 1), 0, 1);
    return Math.hypot(box.x - before.x - wx * k, box.y - before.y - wy * k);
  };
  const spawn = (z: number) => {
    // Never twice in the same lane, so the saber always has somewhere to go.
    const lanes = [-3.3, -1.1, 1.1, 3.3].filter((x) => x !== last);
    last = lanes[Math.floor(Math.random() * lanes.length)];
    boxes.push({ x: last, y: Math.random() < 0.5 ? -1.3 : 0.9, z, colour: last < 0 ? SKY : ORANGE, from: Math.random() < 0.5 ? -1 : 1 });
  };
  for (let z = -14; z > FAR; z -= SPEED * BEAT) spawn(z);
  const hilt = new THREE.Vector3(), end = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const dim = (z: number) => THREE.MathUtils.clamp(1.12 + z / 78, 0, 1);

  return {
    scene, camera,
    resize(aspect) { camera.fov = aspect > 1.2 ? 58 : 72; wideView = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * -HIT * aspect; },
    step(_, dt) {
      clock += dt; mine = Math.max(0, mine - dt); next -= dt;
      if (next <= 0 && dt) { next += BEAT; spawn(FAR); }
      if (!mine) {
        // On its own, the saber sweeps through whatever comes next.
        const coming = boxes.find((box) => box.z < HIT + 2);
        if (coming) { const early = THREE.MathUtils.clamp((HIT - coming.z) / 9, -0.3, 1); aim.set(coming.x + coming.from * early * 3, coming.y + early * 1.8); }
      }
      before.copy(tip);
      tip.lerp(aim, 1 - Math.exp(-dt * (mine ? 26 : 15)));
      const way = tip.x - before.x;

      const beat = Math.pow(1 - ((clock / BEAT) % 1), 3), roll = (clock * SPEED) % 6;
      blocks.begin();
      for (let i = 0; i < 14; i++) {
        const z = roll - i * 6, light = dim(z);
        blocks.box(0, -3.6, z, 11, 0.2, 5.6, '#30373d', light);
        for (const s of [-1, 1]) {
          blocks.box(s * 5.7, -3.4, z, 0.22, 0.3, 5.6, s < 0 ? SKY : ORANGE, light * (0.7 + beat * 0.9));
          // Towers beside the street move like the bars of an equaliser.
          const id = Math.floor((clock * SPEED) / 6) - i, high = 3 + 3.4 * Math.abs(Math.sin(id * 12.9 + s)) + beat * 1.6 * Math.abs(Math.sin(id * 7.1));
          for (let k = 0; k < high; k++) blocks.box(s * (8.6 + Math.abs(Math.sin(id * 3.3)) * 2), -3.2 + k * 1.15, z, 2.4, 0.95, 2.4, k > high - 1.6 ? (s < 0 ? SKY : ORANGE) : STEEL, light * (k > high - 1.6 ? 1 : 0.55));
        }
      }
      boxes = boxes.filter((box) => {
        box.z += SPEED * dt;
        const touch = passed(box) < reach && box.z > HIT - (reach > 2 ? 5 : 2.2) && box.z < HIT + 2.6;
        if (touch && dt) {
          cut++; combo++;
          const tilt = Math.atan2(tip.y - before.y, way || 0.001);
          for (const s of [-1, 1]) halves.push({ x: box.x, y: box.y + s * 0.42, z: box.z, w: 1.6, h: 0.76, colour: box.colour, vx: way * 6 + s * 2, vy: s * 5 + 2, spin: s * 4, age: 0, tilt: THREE.MathUtils.clamp(tilt, -0.7, 0.7) });
          for (let i = 0; i < 9; i++) halves.push({ x: box.x, y: box.y, z: box.z + 0.5, w: 0.2, h: 0.2, colour: i % 3 ? box.colour : SILVER, vx: (Math.random() - 0.5) * 16 + way * 8, vy: Math.random() * 12 - 3, spin: 9, age: 0, tilt: 0 });
          return false;
        }
        if (box.z > -3.4) { combo = 0; return false; }
        const light = dim(box.z);
        blocks.box(box.x, box.y, box.z, 1.6, 1.6, 1.6, box.colour, light);
        blocks.box(box.x, box.y, box.z + 0.82, 0.95, 0.2, 0.06, SILVER, light * 1.2);
        return true;
      });
      halves = halves.filter((p) => (p.age += dt) < 0.9);
      for (const p of halves) {
        p.vy -= dt * 22; p.x += p.vx * dt; p.y += p.vy * dt; p.z += dt * 3;
        const k = Math.min(1, (0.9 - p.age) * 3);
        blocks.box(p.x, p.y, p.z, p.w * k, p.h * k, (p.w > 1 ? 1.6 : 0.2) * k, p.colour, 1, p.spin * p.age * 0.5, 0, p.tilt + p.spin * p.age);
      }
      hilt.set(tip.x * 0.45 + 0.5, -3.1 + tip.y * 0.25, -4.2);
      end.set(tip.x, tip.y, HIT + 0.4);
      const start = hilt.clone().lerp(end, 0.2);
      blocks.bar(hilt, start, 0.24, STEEL);
      blocks.bar(start, end, 0.15, '#ffffff');
      glow.position.copy(start).add(end).multiplyScalar(0.5);
      glow.scale.set(1, start.distanceTo(end) * 1.03, 1);
      glow.quaternion.setFromUnitVectors(up, end.sub(start).normalize());
      blocks.end();
      panel.show('cut', panel.number(mine ? cut : 0));
      panel.show('combo', panel.number(mine ? combo : 0));
    },
  };
}
