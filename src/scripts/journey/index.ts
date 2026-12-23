import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildAr, type ArScene } from '../ar';
import { loadMedia, type Media } from '../media';
import { moving, onMotionChange } from '../motion';
import { buildExtra, type Extra } from './extras';
import { buildHeadset } from './headset';
import { bend, buildDrift, buildLand } from './land';
import { buildPhone } from './phone';
import { buildScreen } from './screen';

export interface Stop { name: string; moving: boolean; device: 'screen' | 'phone' | 'ar'; tint: string }

/** Distance between two stops along the valley, and from the camera to the device at a stop. */
const STEP = 17, REACH = 7.4, EYE = 1.75;
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 30));
const { clamp, lerp, smoothstep } = THREE.MathUtils;

interface Device { group: THREE.Group; media: Media; extra?: Extra; ar?: ArScene; tint: THREE.Color; stop: number; kind: Stop['device']; side: number }

/** One continuous world behind the page. Each marker is a page element; the camera arrives at a stop as its element reaches mid-screen. */
export async function createJourney(canvas: HTMLCanvasElement, markers: HTMLElement[], stops: Stop[]) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setClearColor('#17191c');
  renderer.shadowMap.enabled = !small;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  await breathe();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
  await breathe();

  const key = new THREE.DirectionalLight('#fff6ec', 3.2), edge = new THREE.DirectionalLight('#bcd6ff', 2.2);
  key.castShadow = !small;
  key.shadow.mapSize.setScalar(1024);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -4, near: 1, far: 22 });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target, edge, edge.target);

  const time = { value: 0 }, look = { value: new THREE.Vector2() };
  const shared = {
    uEye: { value: new THREE.Vector3() }, uTime: time, uEnd: { value: 0 }, uTouch: { value: new THREE.Vector3() },
    uLightAt: { value: [0, 1, 2].map(() => new THREE.Vector3(0, -99, 0)) }, uLight: { value: [0, 1, 2].map(() => new THREE.Vector3()) },
  };
  let land = buildLand(shared, small ? 56 : 104, small ? 60 : 88, small ? 0.5 : 0.42);
  scene.add(land, buildDrift(shared, small ? 160 : 420));
  await breathe();

  // Devices. The opening shows a headset between two phones; each later stop shows one project.
  const devices: Device[] = [], files = new Map<string, Media>();
  let dirty = true, running = false, before = 0, slow = 0, centres: number[] = [];
  const media = (stop: Stop) => {
    if (!files.has(stop.name)) files.set(stop.name, stop.device === 'ar' ? { map: { value: null }, ready: true, play() {} } : loadMedia(stop.name, stop.moving, () => { dirty = true; wake(); }));
    return files.get(stop.name)!;
  };
  function add(stop: Stop, index: number, side: number) {
    const file = media(stop), tint = new THREE.Color().setStyle(stop.tint, THREE.LinearSRGBColorSpace);
    const ar = stop.device === 'ar' ? buildAr(() => { dirty = true; wake(); }) : undefined;
    const group = ar ? ar.group : stop.device === 'phone' ? buildPhone(file.map) : buildScreen(file.map, look, time, tint);
    const extra = stop.device === 'phone' ? buildExtra(stop.name, () => { dirty = true; wake(); }) : undefined;
    if (extra) group.add(extra.group);
    scene.add(group);
    devices.push({ group, media: file, extra, ar, tint, stop: index, kind: stop.device, side });
  }
  const opening = stops.filter((stop) => stop.device !== 'screen').slice(0, 2), firstScreen = stops.find((stop) => stop.device === 'screen')!;
  opening.forEach((stop, i) => add(stop, 0, i ? 1 : -1));
  const lens = { uFrom: { value: media(firstScreen).map.value }, uTo: { value: media(firstScreen).map.value }, uMix: { value: 1 } };
  const headset = buildHeadset(lens);
  scene.add(headset);
  await breathe();
  for (const [i, stop] of stops.entries()) { add(stop, i + 1, i % 2 ? -1 : 1); if (i % 3 === 2) await breathe(); }
  const last = markers.length - 1;

  // Page position to world position.
  let wide = true, lighter = false;
  const pointer = new THREE.Vector2(), eased = new THREE.Vector2();
  let touch = 0, at = -1, headsetStop = -1;

  function pose(p: number, out: THREE.Object3D) {
    const z = -p * STEP + REACH;
    out.position.set(bend(z), EYE, z);
    out.up.set(0, 1, 0);
    out.lookAt(bend(z - REACH), EYE - 0.12, z - REACH);
  }
  const rig = new THREE.PerspectiveCamera(), spot = new THREE.Vector3(), turn = new THREE.Quaternion(), tilt = new THREE.Euler();
  /** Puts an object at a place measured from the camera as it stands at a stop. */
  function place(object: THREE.Object3D, stop: number, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, scale: number) {
    pose(stop, rig);
    object.position.copy(spot.set(x, y, -REACH + z).applyQuaternion(rig.quaternion).add(rig.position));
    object.quaternion.copy(rig.quaternion).multiply(turn.setFromEuler(tilt.set(pitch, yaw, roll)));
    object.scale.setScalar(scale);
  }

  /** On tall screens the opening group stands between the menu and the headline, however little room there is. */
  const LOWEST = -0.3, HIGHEST = 2.6;
  let foot = LOWEST, squeeze = 1;
  const stand: typeof place = (object, stop, x, y, z, yaw, pitch, roll, scale) => place(object, stop, x * squeeze, foot + (y - LOWEST) * squeeze, z, yaw, pitch, roll, scale * squeeze);
  function makeRoom() {
    const h = canvas.clientHeight, half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * REACH, title = markers[0].querySelector('h1')!.getBoundingClientRect().top + scrollY;
    const height = (px: number) => (1 - (2 * px) / h) * half;
    foot = Math.max(LOWEST, height(title - 8));
    squeeze = clamp((height(72) - foot) / (HIGHEST - LOWEST), 0.5, 1);
  }

  /** A device waits under the ground and rises as the camera flies towards it. */
  const sunk = (stop: number, p: number) => (1 - smoothstep(p, stop - 0.8, stop - 0.3)) * -5.5;

  /** The opening devices lift out of the way, so the camera never flies through them. */
  const lifted = (p: number) => smoothstep(p, 0.08, 0.42) * 6;

  function arrange(t: number, p: number) {
    devices.forEach(({ group, stop, kind, side, extra, ar }, i) => {
      const near = stop - p < 0.8 && p - stop < 1;
      group.visible = near;
      if (!near) return;
      const bob = Math.sin(t * 0.8 + i * 1.7) * 0.05, yaw = eased.x * 0.16, pitch = eased.y * 0.08;
      // A group of phones stands a little smaller and further in, so none leaves the view.
      const fit = extra?.reach ? 0.84 : 1, inward = extra?.reach ? 0.3 : 0;
      if (stop === 0 && ar) {
        if (wide) place(group, 0, -0.28, 0.74 + bob, -0.9, 0.1 + yaw * 0.4, 0.2 + pitch, 0, 0.32);
        else stand(group, 0, 0.88, 0.5 + bob, 0.1, -0.12 + yaw * 0.4, 0.2 + pitch, 0, 0.3);
      } else if (ar) place(group, stop, wide ? side * 1.6 : 0, (wide ? 0.35 : 1.3) + bob * 0.6, 0, side * (wide ? -0.16 : 0) + yaw * 0.4, 0.16 + pitch * 0.5, 0, wide ? 0.72 : 0.55);
      else if (stop === 0) {
        if (wide) place(group, 0, side < 0 ? -2.75 + inward : -0.2, 0.72 + bob, side < 0 ? -0.2 : -0.9, (side < 0 ? 0.34 : 0.12) + yaw, pitch, side * -0.05, (side < 0 ? 0.62 : 0.56) * fit);
        else stand(group, 0, side * (0.92 - inward * 0.6), (side < 0 ? 0.62 : 0.45) + bob, side < 0 ? 0 : -0.5, side * -0.3 + yaw, pitch, side * -0.06, 0.52 * fit);
      } else if (kind === 'phone') place(group, stop, wide ? side * (1.45 - inward * 0.2) : 0, (wide ? 0.22 : 1.36) + bob, wide ? 0.3 : 0, side * -0.36 + yaw * 1.4 + Math.sin(t * 0.5) * 0.05, pitch, side * -0.04, (wide ? 1.02 : 0.66) * fit);
      else place(group, stop, wide ? side * 1.55 : 0, (wide ? 0.38 : 1.25) + bob * 0.6, 0, wide ? side * -0.24 + yaw * 0.6 : yaw * 0.5, pitch * 0.6, 0, wide ? 0.95 : 0.7);
      group.position.y += stop ? sunk(stop, p) : lifted(p);
      extra?.update(t);
      ar?.update(t, camera, eased.x, eased.y);
    });
    // The headset follows the visitor from one headset project to the next.
    let stop = 0;
    devices.forEach((device) => { if (device.kind === 'screen' && Math.abs(device.stop - p) < Math.abs(stop - p)) stop = device.stop; });
    headset.visible = stop - p < 0.8 && p - stop < 1;
    const bob = Math.sin(t * 0.9) * 0.04;
    if (stop === 0) {
      if (wide) place(headset, 0, 2.55, 0.62 + bob, -0.1, -0.72 + eased.x * 0.2, 0.12 + eased.y * 0.1, 0.05, 0.66);
      else stand(headset, 0, 0.25, 2.05 + bob, -0.4, -0.55 + eased.x * 0.2, 0.32, 0.06, 0.5);
      headset.position.y += lifted(p);
    } else {
      const side = devices.find((device) => device.stop === stop)!.side;
      place(headset, stop, wide ? side * 0.55 : 0.1, (wide ? -1.22 : 2.62) + bob, wide ? 1.1 : 0.2, side * 0.5 + eased.x * 0.2, 0.28, side * -0.05, wide ? 0.36 : 0.3);
      headset.position.y += sunk(stop, p);
    }
    const source = stop === 0 ? media(firstScreen) : devices.find((device) => device.stop === stop)!.media;
    lens.uFrom.value = lens.uTo.value = source.map.value;
    headsetStop = stop;
  }

  function light(p: number) {
    const close = devices.filter((device) => device.group.visible).sort((a, b) => Math.abs(a.stop - p) - Math.abs(b.stop - p)).slice(0, 3);
    for (let i = 0; i < 3; i++) {
      const device = close[i], to = shared.uLight.value[i];
      if (!device) { to.set(0, 0, 0); continue; }
      shared.uLightAt.value[i].copy(device.group.position).add(spot.set(0, 0, 0.9));
      const power = (device.kind === 'screen' ? 1 : 0.5) * device.group.scale.x;
      to.set(device.tint.r, device.tint.g, device.tint.b).multiplyScalar(power);
    }
  }

  function goal() {
    const middle = scrollY + innerHeight / 2;
    let i = 0;
    while (i < last && centres[i + 1] <= middle) i++;
    if (i >= last) return last;
    const f = clamp((middle - centres[i]) / (centres[i + 1] - centres[i]), 0, 1);
    // Linger at each stop, and fly between them.
    return i + lerp(f, f * f * f * (f * (f * 6 - 15) + 10), 0.75);
  }

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function render(t: number, p: number) {
    time.value = t;
    pose(p, camera);
    camera.position.x += eased.x * 0.35;
    camera.position.y -= eased.y * 0.22;
    camera.rotateZ(clamp((bend(camera.position.z - 6) - bend(camera.position.z)) * 0.012, -0.05, 0.05));
    camera.updateMatrixWorld();
    shared.uEye.value.copy(camera.position);
    shared.uEnd.value = smoothstep(p, last - 0.9, last - 0.1);
    look.value.set(-eased.x * 0.05 - (p - Math.round(p)) * 0.05, eased.y * 0.035);
    arrange(t, p);
    light(p);
    key.position.copy(camera.position).add(spot.set(-3, 8, -1));
    key.target.position.copy(camera.position).add(spot.set(0.5, 0, -REACH));
    edge.position.copy(camera.position).add(spot.set(5, 3, -14));
    edge.target.position.copy(key.target.position);
    ray.setFromCamera(new THREE.Vector2(eased.x, -eased.y), camera);
    if (touch > 0.01 && ray.ray.intersectPlane(ground, hit)) shared.uTouch.value.set(hit.x, hit.z, touch);
    else shared.uTouch.value.z = 0;
    renderer.render(scene, camera);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(lighter ? 1 : Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    wide = w / h > 1.1;
    camera.aspect = w / h;
    // Wide enough for a device beside the text, or tall enough for one above it.
    camera.fov = wide ? clamp(2 * THREE.MathUtils.radToDeg(Math.atan(4.25 / camera.aspect / REACH)), 34, 52) : 55;
    camera.updateProjectionMatrix();
    measure();
  }
  function measure() {
    if (!wide) makeRoom();
    centres = markers.map((marker) => { const r = marker.getBoundingClientRect(); return r.top + scrollY + r.height / 2; });
    centres[0] = Math.min(centres[0], innerHeight / 2);
    // The world comes to rest when the page can scroll no further.
    centres[last] = Math.min(centres[last], document.documentElement.scrollHeight - innerHeight / 2);
    dirty = true;
    wake();
  }

  /** On tall screens the text stays below the device, and fades while the next one flies in. */
  function fade(p: number) {
    for (let i = 1; i <= stops.length; i++) (markers[i].firstElementChild as HTMLElement).style.opacity = wide ? '' : String(1 - smoothstep(Math.abs(p - i), 0.2, 0.42));
  }

  function wake() {
    if (running || !centres.length) return;
    running = true;
    before = performance.now();
    requestAnimationFrame(frame);
  }
  function frame(now: number) {
    const gap = now - before, dt = Math.min(gap / 1000, 0.05), still = !moving();
    before = now;
    const to = goal();
    fade(to);
    if (still) {
      // No flight: the view changes from one stop to the next.
      const nearest = Math.round(to);
      if (nearest !== at || dirty) { at = nearest; eased.set(0, 0); touch = 0; render(0, at); }
      files.forEach((file) => file.play(false));
    } else {
      at = at < 0 ? to : lerp(at, to, 1 - Math.exp(-dt * 6));
      eased.lerp(pointer, 1 - Math.exp(-dt * 4));
      touch *= Math.exp(-dt * 0.9);
      render(now / 1000, at);
      const active = new Set(devices.filter((device) => Math.abs(device.stop - at) < 0.75).map((device) => device.media));
      if (headset.visible && headsetStop === 0) active.add(media(firstScreen));
      files.forEach((file) => file.play(active.has(file)));
      // On a device that cannot keep up, draw fewer pixels and less ground.
      slow = gap > 26 && gap < 500 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45 && !lighter) {
        lighter = true;
        scene.remove(land);
        land.geometry.dispose();
        land = buildLand(shared, small ? 44 : 64, small ? 44 : 56, small ? 0.6 : 0.6);
        scene.add(land);
        resize();
      }
    }
    dirty = false;
    if (!still && !document.hidden) requestAnimationFrame(frame);
    else running = false;
  }

  await breathe();
  await renderer.compileAsync(scene, camera);
  resize();
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(measure).observe(document.body);
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', () => { files.forEach((file) => file.play(false)); wake(); });
  addEventListener('pointermove', (event) => {
    if (!moving()) return;
    pointer.set((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
    touch = 1;
  }, { passive: true });
  onMotionChange(() => { dirty = true; wake(); });
}
