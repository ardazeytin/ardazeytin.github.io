import * as THREE from 'three';
import { Blocks, DARK, frame, GREEN, ORANGE, SILVER, SKY, STEEL, SUN, type Demo, type Panel } from './kit';

type Paint = (x: number, y: number, z: number) => string | null;
/** What the team can build. Units are blocks, standing on the floor. */
const plans: Record<string, Paint> = {
  phone(x, y, z) {
    if (Math.abs(x) > 5 || y < 0 || y > 17 || z < 0 || z > 1 || (Math.abs(x) === 5 && (y === 0 || y === 17))) return null;
    if (!z || Math.abs(x) === 5 || y < 1 || y > 16) return STEEL;
    if (Math.hypot(x - 2, y - 13) < 1.9) return SUN;
    if (y >= 6 && y <= 8 && Math.abs(x + 1) < 1.5) return ORANGE;
    return y < 5 + Math.round(Math.sin(x * 0.9)) ? GREEN : SKY;
  },
  headset(x, y, z) {
    const h = y - 2;
    if (z < 0) return z >= -7 && h >= 3 && h <= 4 && (Math.abs(x) === 8 || (z === -7 && Math.abs(x) < 8)) ? STEEL : null;
    if (Math.abs(x) > 8 || h < 0 || h > 8 || z > 5 || (Math.abs(x) === 8 && (h === 0 || h === 8)) || (h < 3 && Math.abs(x) < 2)) return null;
    if (z === 5 && Math.abs(x) < 8 && h > 0 && h < 8) return Math.hypot(Math.abs(x) - 4, h - 4) < 1.6 ? ORANGE : DARK;
    return SILVER;
  },
  rocket(x, y, z) {
    const r = Math.hypot(x, z), wide = y < 15 ? 3.4 : 3.4 - (y - 14) * 0.62;
    if (y < 0 || y > 19) return null;
    if (y < 3) return r < 2.3 - (2 - y) * 0.5 ? (y ? SUN : ORANGE) : null;
    if (r <= wide) return y >= 15 ? ORANGE : z > 2 && Math.hypot(x, y - 10.5) < 1.8 ? SKY : y === 6 ? STEEL : SILVER;
    return y < 9 && (x === 0 || z === 0) && r < 3.5 + (9 - y) * 0.62 ? ORANGE : null;
  },
};
interface Part { x: number; y: number; z: number; colour: string; start: number; fx: number; fy: number; fz: number }
interface Worker { x: number; z: number; pile: number; job: number; face: number; stride: number; skin: string; pause: number }

/** Ten engineers follow one plan. The orange one holds it. */
export function crew(panel: Panel): Demo {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 5, 300), blocks = new Blocks(2400), LOAD = 9;
  scene.add(blocks.mesh);
  const names = Object.keys(plans);
  let plan = 0, parts: Part[] = [], old: (Part & { age: number; vx: number; vz: number })[] = [], jobs = 0, given = 0, clock = 0, finished = 0, wave = 0;
  const workers: Worker[] = Array.from({ length: 10 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (13 + (i % 3) * 2), z: (i - 4.5) * 1.5, pile: i % 2 ? 1 : -1, job: -1, face: 0, stride: i, skin: ['#e8b68f', '#c98d62', '#8f5d3c'][i % 3], pause: i * 0.16 }));

  function build(index: number) {
    old = parts.filter((part) => clock > part.start).map((part) => ({ ...part, age: 0, vx: part.x * 1.6 + (Math.random() - 0.5) * 6, vz: (Math.random() - 0.3) * 12 }));
    plan = index;
    const paint = plans[names[index]];
    parts = [];
    for (let y = 0; y <= 20; y++) for (let x = -9; x <= 9; x++) for (let z = -8; z <= 6; z++) {
      const colour = paint(x, y, z);
      if (colour && !(paint(x + 1, y, z) && paint(x - 1, y, z) && paint(x, y + 1, z) && paint(x, y - 1, z) && paint(x, y, z + 1) && paint(x, y, z - 1))) parts.push({ x, y, z, colour, start: Infinity, fx: 0, fy: 0, fz: 0 });
    }
    jobs = Math.ceil(parts.length / LOAD); given = 0; finished = 0; wave = 0;
    workers.forEach((worker) => { worker.job = -1; });
    panel.buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }
  panel.buttons.forEach((button, i) => button.addEventListener('click', () => { build(i); panel.start(); }));
  build(0);

  function person(x: number, y: number, z: number, face: number, step: number, body: string, skin: string, tall: number, up: number) {
    const s = Math.sin(face), c = Math.cos(face), swing = Math.sin(step) * 0.5;
    const at = (dx: number, dy: number, dz: number, w: number, h: number, d: number, colour: string, rx = 0) => blocks.box(x + (dx * c + dz * s) * tall, y + dy * tall, z + (-dx * s + dz * c) * tall, w * tall, h * tall, d * tall, colour, 1, rx, face, 0);
    at(-0.34, 0.5, swing * 0.7, 0.5, 1, 0.5, DARK); at(0.34, 0.5, -swing * 0.7, 0.5, 1, 0.5, DARK);
    at(0, 1.75, 0, 1.35, 1.5, 0.8, body);
    // Arms go up under a load, or swing.
    for (const side of [-1, 1]) at(side * 0.88, up ? 2.5 : 1.75, up ? 0.2 : -side * swing * 0.5, 0.38, 1.35, 0.42, body);
    at(0, 3.05, 0, 1, 1, 1, skin); at(0, 3.5, -0.08, 1.12, 0.35, 1.12, body);
    at(0, 3.08, 0.5, 0.7, 0.2, 0.1, DARK);
  }

  const target = new THREE.Vector3(0, 6.9, 0), from = new THREE.Vector3(-0.28, 0.34, 1);
  return {
    scene, camera,
    resize() { frame(camera, target, from, 23.5, 13.2); },
    step(_, dt) {
      if (!dt) { parts.forEach((part) => { part.start = -9; }); clock = 0; }
      clock += dt;
      blocks.begin();
      for (let x = -4; x <= 4; x++) for (let z = -2; z <= 2; z++) blocks.box(x * 4.6, -0.3, z * 4.6 + 0.6, 4.45, 0.6, 4.45, '#3a4248', 0.8 + ((x * 7 + z * 13 + 90) % 5) * 0.05);
      // The plan shows as small points until real blocks take their place.
      let done = 0;
      for (const part of parts) {
        const t = (clock - part.start) * 1.9;
        if (t < 0) { blocks.box(part.x, part.y + 0.5, part.z, 0.2, 0.2, 0.2, ORANGE, 0.9); continue; }
        if (t >= 1) done++;
        const k = Math.min(1, t), e = 1 - (1 - k) ** 3;
        blocks.box(part.fx + (part.x - part.fx) * e, part.fy + (part.y + 0.5 - part.fy) * e + Math.sin(k * Math.PI) * 3, part.fz + (part.z - part.fz) * e, 0.96, 0.96, 0.96, part.colour, 1 + (1 - k) * 0.3, (1 - e) * 4, (1 - e) * 3);
      }
      old = old.filter((part) => (part.age += dt) < 1.1);
      for (const part of old) { const k = 1 - part.age / 1.1; blocks.box(part.x + part.vx * part.age, Math.max(0.4, part.y + 6 * part.age - 30 * part.age ** 2), part.z + part.vz * part.age, k, k, k, part.colour, 1, part.age * 5, part.age * 4); }
      for (const s of [-1, 1]) for (let i = 0; i < 14; i++) blocks.box(s * 17 + (i % 3) - 1, 0.5 + Math.floor(i / 6), Math.floor(i / 3) % 2 * 1.1 - 3 + (i % 2), 0.96, 0.96, 0.96, [ORANGE, SILVER, SKY, STEEL][i % 4]);

      const complete = done === parts.length;
      if (complete && dt) { finished += dt; wave = Math.min(1, wave + dt * 3); if (finished > 5) build((plan + 1) % names.length); }
      workers.forEach((worker, i) => {
        let gx: number, gz: number;
        const loaded = worker.job >= 0;
        if (loaded) { const part = parts[Math.min(parts.length - 1, worker.job * LOAD + 4)]; gx = THREE.MathUtils.clamp(part.x + worker.pile * 3, -10, 10); gz = i % 4 < 2 ? 5.5 + (i % 3) : -4.5 - (i % 3); if (plan === 1 && gz > 0) gz += 2.5; }
        else if (given < jobs) { gx = worker.pile * (15 - (i % 3)); gz = (i % 5) * 1.4 - 2.5; }
        else { gx = worker.pile * (10.5 + (i % 5) * 1.6); gz = 6.5 - (i % 5) * 1.5; }
        const dx = gx - worker.x, dz = gz - worker.z, far = Math.hypot(dx, dz), go = Math.min(far, dt * 15);
        worker.pause = Math.max(0, worker.pause - dt);
        if (far > 0.2 && !worker.pause) { worker.x += dx / far * go; worker.z += dz / far * go; worker.face = Math.atan2(dx, dz); worker.stride += dt * 17; }
        else if (far <= 0.2 && !worker.pause) {
          if (loaded) {
            for (let k = 0; k < LOAD; k++) { const part = parts[worker.job * LOAD + k]; if (part) { part.start = clock + k * 0.045; part.fx = worker.x; part.fy = 4.6; part.fz = worker.z; } }
            worker.job = -1; worker.pause = 0.25;
          } else if (given < jobs) { worker.job = given++; worker.pause = 0.12; }
          else worker.face *= Math.exp(-dt * 6);
        }
        const hop = wave && far < 0.3 ? Math.abs(Math.sin(clock * 7 + i)) * 1.3 * Math.max(0, 1 - finished / 3) : 0;
        person(worker.x, hop, worker.z, worker.face, far > 0.2 ? worker.stride : 0, i % 3 ? SILVER : STEEL, worker.skin, 1, loaded || hop ? 1 : 0);
        if (worker.job >= 0) for (let k = 0; k < 4; k++) blocks.box(worker.x + (k % 2) * 0.72 - 0.36, 4 + Math.floor(k / 2) * 0.72, worker.z, 0.7, 0.7, 0.7, parts[Math.min(parts.length - 1, worker.job * LOAD + k * 2)].colour);
      });
      // The lead stands in front, turning between the plan and the team.
      const look = Math.PI - 0.5 + Math.sin(clock * 0.9) * 0.6;
      person(-7.5, 0, 9.3, wave ? 0 : look, 0, ORANGE, '#c98d62', 1.35, wave);
      blocks.end();
      panel.show('progress', new Intl.NumberFormat(document.documentElement.lang, { style: 'percent' }).format(Math.floor(done / parts.length * 100) / 100));
    },
  };
}
