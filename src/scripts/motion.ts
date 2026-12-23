/** One switch for all movement on the site: the system setting, plus the visitor's own choice. */
const KEY = 'motion';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const listeners = new Set<() => void>();

function saved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
let on = saved() ? saved() === 'on' : !reduced;

export const moving = () => on;
export const onMotionChange = (listener: () => void) => { listeners.add(listener); };
export function setMotion(value: boolean) {
  on = value;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* Private browsing: applies to this page only. */ }
  document.documentElement.dataset.motion = on ? 'on' : 'off';
  listeners.forEach((listener) => listener());
}
