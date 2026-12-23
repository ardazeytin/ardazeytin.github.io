import * as THREE from 'three';

/** Height of the picture as a share of its file. The rest, below it, holds the depth of the scene. */
export const lookInside = /* glsl */ `
  float depthOf(sampler2D map, vec2 p) { return texture2D(map, vec2(clamp(p.x, 0.002, 0.998), clamp(p.y, 0.01, 0.985) / 3.0)).r; }
  vec3 pictureOf(sampler2D map, vec2 p) { return texture2D(map, vec2(clamp(p.x, 0.002, 0.998), (1.0 + 2.0 * clamp(p.y, 0.003, 0.997)) / 3.0)).rgb; }
  /** Looks into the picture from the side: near things move more than far things, and hide what is behind them. */
  vec3 lookInside(sampler2D map, vec2 uv, vec2 shift) {
    uv = (uv - 0.5) * (1.0 - 0.9 * max(abs(shift.x), abs(shift.y))) + 0.5;
    float layer = 1.0, before = 0.0; vec2 at = uv + shift * 0.5;
    for (int i = 0; i < 16; i++) {
      float d = depthOf(map, at);
      if (d >= layer) { layer += (1.0 / 16.0) * clamp((d - layer) / max(d - layer + before, 0.001), 0.0, 1.0); break; }
      before = layer - d;
      layer -= 1.0 / 16.0;
      at = uv + shift * (layer - 0.5);
    }
    return pictureOf(map, uv + shift * (layer - 0.5));
  }`;

export interface Media { map: THREE.IUniform<THREE.Texture | null>; ready: boolean; loaded?: Promise<THREE.Texture>; play(on: boolean): void }

/** A still that turns into its video the first time it plays. */
export function loadMedia(name: string, moving: boolean, changed: () => void): Media {
  const media: Media = { map: { value: null }, ready: false, play };
  let video: HTMLVideoElement | undefined;
  const setup = (texture: THREE.Texture) => { texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter; return texture; };
  media.loaded = new Promise((resolve) => {
    const still = setup(new THREE.TextureLoader().load(`/media/window/${name}.jpg`, async () => {
      // Unpacked in the background, so that drawing it does not hold up the page.
      await (still.image as HTMLImageElement).decode().catch(() => {});
      media.ready = true;
      resolve(still);
      changed();
    }, undefined, () => resolve(still)));
    media.map.value = still;
  });
  function play(on: boolean) {
    if (!moving) return;
    if (!on) { video?.pause(); return; }
    if (!video) {
      video = Object.assign(document.createElement('video'), { src: `/media/window/${name}.mp4`, muted: true, loop: true, playsInline: true });
      const film = video;
      film.addEventListener('playing', () => { media.map.value?.dispose(); media.map.value = setup(new THREE.VideoTexture(film)); }, { once: true });
    }
    if (video.paused) void video.play().catch(() => {});
  }
  return media;
}
