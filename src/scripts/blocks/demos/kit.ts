import * as THREE from 'three';
import { onMotionChange } from '../../motion';
import { lightBlock, type View } from '../shared';

export const ORANGE = '#ff5b1e', SILVER = '#dfe5e7', STEEL = '#7d888f', DARK = '#2b3136', SKY = '#58b7e8', GREEN = '#6fcf6a', SUN = '#ffc93d';

/** Blocks with the site's own light, drawn alone or many at once. */
export const blockMaterial = () => new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec3 vColour, vNormal;
    void main() {
      mat4 place = modelMatrix;
      #ifdef USE_INSTANCING
        place = modelMatrix * instanceMatrix;
      #endif
      vColour = vec3(1.0);
      #ifdef USE_INSTANCING_COLOR
        vColour = instanceColor;
      #endif
      vNormal = mat3(place) * normal;
      gl_Position = projectionMatrix * viewMatrix * place * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `varying vec3 vColour, vNormal; ${lightBlock}
    void main() { gl_FragColor = vec4(lightBlock(vColour, normalize(vNormal)) * 1.05, 1.0); }`,
});

const colours = new Map<string, THREE.Color>();
export const colourOf = (name: string) => colours.get(name) ?? colours.set(name, new THREE.Color().setStyle(name, THREE.LinearSRGBColorSpace)).get(name)!;

/** A box of blocks that is filled again for every frame, and still drawn in one go. */
export class Blocks {
  mesh: THREE.InstancedMesh;
  private at = new THREE.Vector3(); private size = new THREE.Vector3(); private turn = new THREE.Quaternion(); private angles = new THREE.Euler(); private matrix = new THREE.Matrix4(); private tone = new THREE.Color();
  constructor(private room: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), blockMaterial(), room);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, this.tone);
    this.mesh.count = 0;
  }
  begin() { this.mesh.count = 0; }
  box(x: number, y: number, z: number, w: number, h: number, d: number, colour: string | THREE.Color, shade = 1, rx = 0, ry = 0, rz = 0) {
    this.turn.setFromEuler(this.angles.set(rx, ry, rz));
    this.put(x, y, z, w, h, d, colour, shade);
  }
  /** A bar from one point to another. */
  bar(from: THREE.Vector3, to: THREE.Vector3, thick: number, colour: string) {
    const way = to.clone().sub(from), long = way.length();
    this.turn.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.divideScalar(long));
    this.put((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2, thick, long, thick, colour, 1);
  }
  private put(x: number, y: number, z: number, w: number, h: number, d: number, colour: string | THREE.Color, shade: number) {
    if (this.mesh.count >= this.room) return;
    const i = this.mesh.count++;
    this.mesh.setMatrixAt(i, this.matrix.compose(this.at.set(x, y, z), this.turn, this.size.set(w, h, d)));
    this.mesh.setColorAt(i, this.tone.copy(typeof colour === 'string' ? colourOf(colour) : colour).multiplyScalar(shade));
  }
  end() { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
}

export interface Demo { scene: THREE.Scene; camera: THREE.PerspectiveCamera; resize(aspect: number): void; step(time: number, dt: number): void; drawn?(calls: number, ms: number): void; heavy?(): boolean }
/** What a demo shares with the page round it. */
export interface Panel {
  stage: HTMLElement;
  show(name: string, text: string): void;
  buttons: HTMLButtonElement[];
  number(value: number, digits?: number): string;
  /** Visitors who paused motion still get a demo they start themselves. */
  start(): void;
}

export function demoView(stage: HTMLElement, wake: () => void, make: (panel: Panel) => Demo): View {
  const card = stage.closest<HTMLElement>('[data-demo]')!, language = document.documentElement.lang;
  let started = false, fresh = true;
  const demo = make({
    stage,
    show(name, text) { const place = card.querySelector(`[data-out="${name}"]`); if (place && place.textContent !== text) place.textContent = text; },
    buttons: [...card.querySelectorAll<HTMLButtonElement>('button')],
    number: (value, digits = 0) => value.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits }),
    start() { started = true; wake(); },
  });
  // Loose blocks may fly past the edge, except inside the headset.
  const bleed = stage.dataset.name === 'saber' ? 0 : 0.12;
  demo.camera.zoom = 1 / (1 + bleed * 2);
  onMotionChange(() => { started = false; });
  return {
    element: stage, scene: demo.scene, camera: demo.camera, bleed,
    resize(width, height) { demo.camera.aspect = width / height; demo.resize(width / height); demo.camera.updateProjectionMatrix(); },
    update(time, dt, still) {
      const run = !still || started;
      if (run || fresh) demo.step(time, run ? dt : 0);
      fresh = false;
      return run;
    },
    drawn: demo.drawn?.bind(demo),
    heavy: demo.heavy?.bind(demo),
  };
}

/** Moves the camera back until this much fits round its target. */
export function frame(camera: THREE.PerspectiveCamera, target: THREE.Vector3, from: THREE.Vector3, halfWidth: number, halfHeight: number) {
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  camera.position.copy(from).normalize().multiplyScalar(Math.max(halfHeight / half, halfWidth / (half * camera.aspect))).add(target);
  camera.lookAt(target);
}
