import * as THREE from 'three';
import { moving, onMotionChange } from '../motion';
import { arView } from './ar';
import { bust } from './bust';
import { demo } from './demos';
import { handset } from './handset';
import { panorama } from './panorama';
import { sculpture } from './sculpture';
import { sea } from './sea';
import type { View } from './shared';
import { windowView } from './window';

interface Slot { view: View; canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D; width: number; height: number; visible: boolean; dirty: boolean; drawnAt: number }

/** One renderer draws every 3D view on the page and copies the result into each view's own canvas,
    so the views scroll with the page and the browser keeps a single graphics context. */
export function startBlocks(elements: HTMLElement[]) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  // Asking the graphics driver for its shader log makes the page wait, so only do it while developing.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const slots = new Map<Element, Slot>();
  let running = false, last = 0, slow = 0, density = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
  let roomX = 0, roomY = 0;

  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  /** Room for the largest view, made before anyone scrolls: growing it later costs a visible pause. */
  function makeRoom() {
    roomX = roomY = 0;
    elements.forEach((element) => {
      const spread = 1 + (slots.get(element)?.view.bleed ?? 0) * 2;
      roomX = Math.max(roomX, Math.round(element.offsetWidth * spread * density));
      roomY = Math.max(roomY, Math.round(element.offsetHeight * spread * density));
    });
    renderer.setSize(roomX, roomY, false);
  }

  function measure(slot: Slot) {
    const { offsetWidth: w, offsetHeight: h } = slot.view.element;
    if (!w || !h) return;
    const spread = 1 + slot.view.bleed * 2;
    slot.width = Math.round(w * spread * density);
    slot.height = Math.round(h * spread * density);
    slot.view.resize(w, h);
    if (slot.width > roomX || slot.height > roomY) {
      roomX = Math.max(roomX, slot.width);
      roomY = Math.max(roomY, slot.height);
      renderer.setSize(roomX, roomY, false);
    }
    slot.dirty = true;
  }

  function draw({ view, canvas, pen, width, height }: Slot, began: number) {
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, width, height);
    renderer.setScissor(0, 0, width, height);
    renderer.render(view.scene, view.camera);
    view.drawn?.(renderer.info.render.calls, performance.now() - began);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    else pen.clearRect(0, 0, width, height);
    pen.drawImage(renderer.domElement, 0, roomY - height, width, height, 0, 0, width, height);
  }

  function show(slot: Slot, began: number, now: number) {
    draw(slot, began);
    slot.dirty = false;
    slot.drawnAt = now;
    slot.view.element.classList.add('live');
  }

  function frame(now: number) {
    const gap = now - last, dt = Math.min(gap / 1000, 0.05), still = !moving();
    last = now;
    let busy = false;
    const turns: Slot[] = [];
    for (const slot of slots.values()) {
      if (!slot.visible) continue;
      const began = performance.now(), active = slot.view.update(now / 1000, dt, still);
      slot.dirty ||= active;
      // A phone's graphics chip manages one project picture a frame, so those take turns. Demos are drawn every time.
      if (slot.dirty && small && slot.view.element.dataset.blocks !== 'demo') turns.push(slot);
      else if (slot.dirty) show(slot, began, now);
      busy ||= active;
    }
    turns.sort((a, b) => a.drawnAt - b.drawnAt);
    if (turns.length) show(turns[0], performance.now(), now);
    busy ||= turns.length > 1;
    // On a device that cannot keep up, draw fewer pixels.
    if ([...slots.values()].some((slot) => slot.visible && slot.view.heavy?.())) slow = 0;
    slow = gap > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && density > 0.8) { slow = 0; density *= 0.75; makeRoom(); slots.forEach(measure); }
    if (busy && !document.hidden) requestAnimationFrame(frame);
    else running = false;
  }

  const seen = new IntersectionObserver((entries) => {
    entries.forEach((entry) => { const slot = slots.get(entry.target)!; slot.visible = entry.isIntersecting; slot.dirty = true; });
    wake();
  }, { rootMargin: '-8% 0px' });
  const near = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }) => {
      near.unobserve(target);
      waiting.push(target as HTMLElement);
    });
    if (!building) void next();
  }, { rootMargin: '1400px 0px' });

  // One view at a time, so the page stays responsive while they are built.
  const waiting: HTMLElement[] = [];
  let building = false;
  async function next() {
    const element = waiting.shift();
    building = !!element;
    if (!element) return;
    await build(element);
    setTimeout(next, 30);
  }
  async function build(element: HTMLElement) {
    const kind = element.dataset.blocks;
    const touch = () => { const slot = slots.get(element); if (slot) slot.dirty = true; wake(); };
    const view = kind === 'sculpture' ? sculpture(element, touch) : kind === 'sea' ? sea(element, touch) : kind === 'bust' ? bust(element, small ? 2.6 : 2.7, touch) : kind === 'phone' ? handset(element, touch) : kind === 'demo' ? demo(element, touch) : kind === 'ar' ? arView(element, touch) : kind === 'panorama' ? panorama(element, touch) : windowView(element, touch);
    // Shaders are prepared in the background; the plain picture stays until then.
    await renderer.compileAsync(view.scene, view.camera);
    // So is the picture, which would otherwise be sent to the graphics chip while the page scrolls.
    if (view.picture) renderer.initTexture(await view.picture);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.inset = `${-view.bleed * 100}%`;
    canvas.style.width = canvas.style.height = `${(1 + view.bleed * 2) * 100}%`;
    element.append(canvas);
    slots.set(element, { view, canvas, pen: canvas.getContext('2d')!, width: 0, height: 0, visible: false, dirty: true, drawnAt: 0 });
    sized.observe(element);
    seen.observe(element);
  }
  const sized = new ResizeObserver((entries) => { entries.forEach(({ target }) => measure(slots.get(target)!)); wake(); });
  const refresh = () => { slots.forEach((slot) => { slot.dirty = true; }); wake(); };

  makeRoom();
  elements.forEach((element) => near.observe(element));
  // Each view decides for itself whether scrolling changes it.
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  onMotionChange(refresh);
}
