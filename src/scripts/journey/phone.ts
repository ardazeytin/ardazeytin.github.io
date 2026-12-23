import * as THREE from 'three';

export const PHONE_W = 1.8;
export const PHONE_H = 3.467;

function slab(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** An unbranded phone, screen towards +z, with a picture or video on it. Without one, its screen is a camera view: you look through it. */
export function buildPhone(map: THREE.IUniform | undefined) {
  const group = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({ color: '#8d959b', roughness: 0.32, metalness: 0.75, clearcoat: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#050607', roughness: 0.12, clearcoat: 1 });
  const hull = slab(PHONE_W + 0.13, PHONE_H + 0.13, 0.3), front = slab(PHONE_W + 0.12, PHONE_H + 0.12, 0.295);
  if (!map) { hull.holes.push(slab(PHONE_W + 0.07, PHONE_H + 0.07, 0.27)); front.holes.push(slab(PHONE_W, PHONE_H, 0.24)); }
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(hull, { depth: 0.12, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 5, curveSegments: 20 }), metal);
  body.position.z = -0.16;
  const face = new THREE.Mesh(new THREE.ShapeGeometry(front, 20), glass);
  face.position.z = 0;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(PHONE_W, PHONE_H), new THREE.ShaderMaterial({
    transparent: true, depthWrite: !!map, uniforms: { uMap: map ?? { value: null } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying vec2 vUv; varying vec3 vN, vV;
      void main() {
        vec2 size = vec2(${PHONE_W.toFixed(3)}, ${PHONE_H.toFixed(3)}), q = abs(vUv - 0.5) * size - size * 0.5 + 0.24;
        float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.24;
        vec3 n = normalize(vN), v = normalize(vV), r = reflect(-v, n);
        vec3 c = texture2D(uMap, vUv).rgb;
        // A soft studio light slides over the glass as the phone turns.
        float sheen = smoothstep(0.06, 0.0, abs(vUv.x * 0.55 + vUv.y * 0.35 - 0.42 - r.x * 1.3)) * 0.07;
        c += sheen + pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.25;
        gl_FragColor = vec4(c, 1.0 - smoothstep(-0.006, 0.006, edge));
        ${map ? '' : /* glsl */ `
        // The camera view: a little light on the glass, and the corners of a viewfinder.
        vec2 fromEdge = size * 0.5 - abs(vUv - 0.5) * size - 0.17;
        float corner = step(0.0, min(fromEdge.x, fromEdge.y)) * step(min(fromEdge.x, fromEdge.y), 0.022) * step(max(fromEdge.x, fromEdge.y), 0.26);
        float light = sheen * 1.6 + pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.25;
        gl_FragColor = vec4(mix(vec3(1.0, 0.93, 0.82), vec3(1.0), corner), max(corner * 0.95, light + 0.035) * (1.0 - smoothstep(-0.006, 0.006, edge)));`}
      }`,
  }));
  screen.position.z = 0.004;
  const button = new THREE.BoxGeometry(0.03, 0.42, 0.06);
  for (const [x, y, s] of [[1, 0.65, 1], [-1, 0.85, 0.7], [-1, 0.45, 0.7]]) {
    const key = new THREE.Mesh(button, metal);
    key.position.set(x * (PHONE_W / 2 + 0.105), y, -0.1);
    key.scale.y = s;
    group.add(key);
  }
  body.castShadow = true;
  group.add(body, face, screen);
  return group;
}
