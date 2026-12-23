import * as THREE from 'three';
import { instanced, turnBlock, type View } from './shared';

const HEIGHT = 4, DISTANCE = 13;

/** The portrait, carved from small blocks. It turns to face the pointer, and its base keeps breaking into loose blocks. */
export function bust(element: HTMLElement, detail: number, wake: () => void): View {
  const uniforms = {
    uMap: { value: null as THREE.Texture | null }, uCell: { value: 0.03 }, uTime: { value: 0 }, uReveal: { value: 0 }, uTouch: { value: new THREE.Vector3() },
  };
  const mesh = new THREE.Mesh(new THREE.BufferGeometry() as THREE.BufferGeometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uCell, uTime, uReveal; uniform vec3 uTouch; attribute vec4 aCell;
      varying vec3 vColour, vNormal; varying float vLoose; ${turnBlock}
      float raw(vec2 uv) { return texture2D(uMap, vec2(uv.x, uv.y * 0.5)).r; }
      void main() {
        float a = aCell.z, b = aCell.w; vec2 uv = aCell.xy, p = uv - 0.5;
        vColour = texture2D(uMap, vec2(uv.x, 0.5 + uv.y * 0.5)).rgb;
        float d = raw(uv);
        // Bend the face round, as a head is, and step the depth so the blocks show.
        float z = d * 1.55 - p.x * p.x * 3.4 - max(p.y - 0.18, 0.0) * 1.5;
        vec3 home = vec3(p * ${HEIGHT.toFixed(1)}, floor(z / uCell * 0.7 + a * 0.55) * uCell / 0.7 - 0.7);
        float low = smoothstep(-0.27, -0.47, p.y + (a - 0.5) * 0.16), t = fract(uTime * (0.06 + b * 0.1) + a * 13.0), free = low * step(0.35, b);
        home += vec3(p.x * 1.6 * t + sin(uTime + a * 30.0) * 0.06, -t * 1.0 - low * 0.12, (a - 0.35) * t * 1.6) * free;
        float touch = exp(-dot(home.xy - uTouch.xy, home.xy - uTouch.xy) * 4.5) * uTouch.z;
        home += vec3(p * 0.7, 0.5 + a * 0.9) * touch * step(0.45, b);
        float r = clamp(uReveal * 2.0 - (1.0 - uv.y) * 0.5 - a * 0.5, 0.0, 1.0), e = 1.0 - pow(1.0 - r, 3.0);
        vec3 at = mix(home + vec3((a - 0.5) * 5.0, -3.0 - b * 2.0, 1.0 + a * 3.0), home, e);
        float busy = max(1.0 - e, max(free * t, touch * step(0.45, b)));
        float size = step(0.13, d) * smoothstep(0.0, 0.2, r) * (1.0 - free * t * 0.75) * mix(1.0, 1.7, free * step(0.8, b));
        float deep = uCell * mix(26.0, 1.0, smoothstep(0.0, 0.08, busy));
        vec3 local = position * vec3(uCell * 1.01, uCell * 1.01, deep) * size;
        local.z -= deep * 0.5 * size;
        mat3 spin = turnBlock(busy * (a * 7.0 + 0.4) * step(0.02, busy));
        vNormal = mat3(modelMatrix) * (spin * normal);
        // Slope of the face, so light wraps round it and not only over single blocks.
        vec2 s = vec2(raw(uv + vec2(0.012, 0.0)) - raw(uv - vec2(0.012, 0.0)), raw(uv + vec2(0.0, 0.012)) - raw(uv - vec2(0.0, 0.012)));
        if (normal.z > 0.5) vNormal = normalize(vNormal + mat3(modelMatrix) * vec3(-s * 4.0, 0.0));
        vLoose = free * step(0.86, b);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + spin * local, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColour, vNormal; varying float vLoose;
      void main() {
        vec3 n = normalize(vNormal), base = mix(vColour, vec3(1.0, 0.357, 0.118), vLoose);
        float key = max(dot(n, normalize(vec3(-0.25, 0.5, 0.85))), 0.0);
        float warm = pow(max(dot(n, normalize(vec3(-1.0, 0.1, 0.25))), 0.0), 1.6), cool = pow(max(dot(n, normalize(vec3(1.0, 0.25, 0.2))), 0.0), 1.6);
        vec3 c = base * (0.2 + 0.95 * key) + (0.14 + base * 0.95) * (vec3(1.0, 0.36, 0.12) * warm * 1.25 + vec3(0.36, 0.62, 1.0) * cool * 0.5);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 1, 40), bleed = 0.12;
  scene.add(mesh);
  camera.position.z = DISTANCE;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((HEIGHT * (1 + bleed * 2)) / 2 / DISTANCE));
  let loaded = false;
  new THREE.TextureLoader().load('/media/window/avatar.jpg', (texture) => { uniforms.uMap.value = texture; loaded = true; wake(); });
  const pointer = new THREE.Vector2(), eased = new THREE.Vector2();
  addEventListener('pointermove', (event) => {
    const r = element.getBoundingClientRect(), x = (event.clientX - r.left - r.width / 2) / r.height, y = (event.clientY - r.top - r.height / 2) / r.height;
    pointer.set(THREE.MathUtils.clamp(x, -1.2, 1.2), THREE.MathUtils.clamp(y, -1, 1));
    if (Math.abs(x) < 0.6 && Math.abs(y) < 0.6) uniforms.uTouch.value.set(x * HEIGHT, -y * HEIGHT, 1);
  }, { passive: true });
  return {
    element, scene, camera, bleed,
    resize(_width, height) {
      const rows = Math.round(height / detail), count = rows * rows, cells = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) cells.set([((i % rows) + 0.5) / rows, (Math.floor(i / rows) + 0.5) / rows, Math.random(), Math.random()], i * 4);
      mesh.geometry.dispose();
      mesh.geometry = instanced(count);
      mesh.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 4));
      uniforms.uCell.value = HEIGHT / rows;
    },
    update(time, dt, still) {
      if (!loaded) return false;
      uniforms.uReveal.value = still ? 1 : Math.min(1, uniforms.uReveal.value + dt * 0.6);
      uniforms.uTouch.value.z *= still ? 0 : Math.exp(-dt * 2.2);
      if (!still) uniforms.uTime.value = time;
      eased.lerp(pointer, 1 - Math.exp(-dt * 4));
      const sway = still ? 0 : Math.sin(time * 0.5) * 0.14;
      mesh.rotation.set(eased.y * 0.16, still ? 0 : eased.x * 0.36 + sway, 0);
      return !still;
    },
  };
}
