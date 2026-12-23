import * as THREE from 'three';
import { Blocks, colourOf, DARK, frame, ORANGE, SILVER, SKY, STEEL, SUN, type Demo, type Panel } from './kit';

const HIGH = 1.5, WIDE = 9, SHOWN = 7;
interface Slab { x: number; z: number; w: number; d: number; colour: THREE.Color }
interface Piece extends Slab { y: number; vx: number; vy: number; vz: number; h: number; spin: number; age: number }

/** A one-thumb game: a tower that stands on a phone. It plays by itself until somebody taps. */
export function stack(panel: Panel): Demo {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 5, 300), blocks = new Blocks(500);
  scene.add(blocks.mesh);
  const ramp = [ORANGE, SUN, SILVER, SKY, '#7a6be0', '#e0527e'];
  const colour = (n: number) => { const at = (n * 0.16) % ramp.length, i = Math.floor(at); return colourOf(ramp[i]).clone().lerp(colourOf(ramp[(i + 1) % ramp.length]), at - i); };
  let tower: Slab[], pieces: Piece[] = [], along = 0, sink = 0, playing = false, over = 0, best = 0, clock = 0, aim = 0.3, flash = 0;
  const button = panel.buttons[0];

  function reset(count = 1) {
    tower = Array.from({ length: count }, (_, i) => ({ x: 0, z: 0, w: WIDE, d: WIDE, colour: colour(i) }));
    sink = Math.max(0, count - SHOWN); along = -13; over = 0; clock = 0;
  }
  const axis = () => (tower.length % 2 ? 'x' : 'z') as 'x' | 'z';
  const side = () => (axis() === 'x' ? 'w' : 'd') as 'w' | 'd';
  const score = () => tower.length - 1;
  function throwOff(slab: Slab, y: number, way: number) {
    const a = axis();
    pieces.push({ ...slab, y, h: HIGH, vx: a === 'x' ? way * 5 : 0, vz: a === 'z' ? way * 5 : 0, vy: 0, spin: way * 1.6, age: 0 });
  }
  function drop() {
    const last = tower[tower.length - 1], a = axis(), s = side(), off = along - last[a], left = last[s] - Math.abs(off), y = tower.length * HIGH;
    const next: Slab = { ...last, [a]: along, colour: colour(tower.length) };
    if (left <= 0.4) {
      throwOff(next, y, Math.sign(off));
      over = 0.01;
      if (playing) best = Math.max(best, score());
      return;
    }
    if (Math.abs(off) < 0.55) {
      // Right on top: the slab keeps its size, grows a little and sends out a ring.
      next[a] = last[a];
      next[s] = Math.min(WIDE, last[s] + 0.4);
      flash = 1;
      for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2; pieces.push({ x: next.x + Math.cos(t) * next.w * 0.6, z: next.z + Math.sin(t) * next.d * 0.6, y, w: 0.55, d: 0.55, h: 0.55, colour: next.colour, vx: Math.cos(t) * 11, vz: Math.sin(t) * 11, vy: 6, spin: 5, age: 0 }); }
    } else {
      next[s] = left;
      next[a] = last[a] + off / 2;
      throwOff({ ...next, [s]: Math.abs(off), [a]: along + Math.sign(off) * (left / 2) }, y, Math.sign(off));
    }
    tower.push(next);
    clock = Math.random() < 0.5 ? 0 : Math.PI;
    aim = Math.random() * 0.9;
  }
  function tap() {
    if (!playing || over) { playing = true; reset(); button.textContent = button.dataset.drop!; }
    else drop();
    if (over) button.textContent = button.dataset.again!;
    panel.show('score', panel.number(score()));
    panel.show('best', panel.number(best));
    panel.start();
  }
  panel.stage.addEventListener('click', tap);
  button.addEventListener('click', tap);
  reset(5);

  const target = new THREE.Vector3(0, 3.6, 0), from = new THREE.Vector3(0.62, 0.62, 1);
  return {
    scene, camera,
    resize() { frame(camera, target, from, 18.5, 13.4); },
    step(_, dt) {
      clock += dt * Math.min(2.6, 1.5 + tower.length * 0.03);
      const before = along - tower[tower.length - 1][axis()];
      along = -Math.cos(clock) * 11.5;
      const now = along - tower[tower.length - 1][axis()];
      if (over) { over += dt; if (over > 9 || (!playing && over > 1.5)) { playing = false; button.textContent = button.dataset.play!; reset(5); } }
      else if (!playing && dt && tower.length < 40 && (Math.abs(now) < aim || before * now < 0)) drop();
      else if (!playing && tower.length >= 40) reset(5);
      sink += (Math.max(0, tower.length - SHOWN) - sink) * (1 - Math.exp(-dt * 6));
      flash *= Math.exp(-dt * 5);

      blocks.begin();
      // The phone lies on its back, and the tower sinks into its screen as it grows.
      blocks.box(0, -0.75, 0, 27, 1.1, 16, STEEL);
      blocks.box(0, -0.68, 0, 26.4, 1.12, 15.4, DARK);
      blocks.box(0, -0.1, 0, 25, 0.1, 14, SKY, 0.62 + flash * 0.4);
      for (let i = -5; i <= 5; i++) blocks.box(i * 2.27, -0.04, 0, 0.07, 0.04, 14, SILVER, 0.75);
      for (let i = -3; i <= 3; i++) blocks.box(0, -0.04, i * 2.27, 25, 0.04, 0.07, SILVER, 0.75);
      blocks.box(-11.4, 0, 0, 0.7, 0.1, 3.4, DARK);
      blocks.box(5, -0.7, 8.1, 3.4, 0.5, 0.3, SILVER);
      const slabAt = (slab: Slab, y: number, shade = 1) => {
        const low = Math.max(0, y - sink * HIGH), high = y - sink * HIGH + HIGH;
        if (high > 0.02) blocks.box(slab.x, (low + high) / 2, slab.z, slab.w, high - low, slab.d, slab.colour, shade);
      };
      tower.forEach((slab, i) => slabAt(slab, i * HIGH, 1 + (i === tower.length - 1 ? flash * 0.5 : 0)));
      if (!over) slabAt({ ...tower[tower.length - 1], [axis()]: along, colour: colour(tower.length) }, tower.length * HIGH);
      pieces = pieces.filter((p) => (p.age += dt) < 1.6);
      for (const p of pieces) {
        p.vy -= dt * 38; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const fade = Math.min(1, (1.6 - p.age) * 1.6);
        blocks.box(p.x, p.y - sink * HIGH + HIGH / 2, p.z, p.w * fade, p.h * fade, p.d * fade, p.colour, 1, p.vz ? p.spin * p.age : 0, 0, p.vx ? -p.spin * p.age : 0);
      }
      blocks.end();
    },
  };
}
