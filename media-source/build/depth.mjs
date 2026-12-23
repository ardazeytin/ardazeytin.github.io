import { pipeline, RawImage } from '@huggingface/transformers';
import { readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
const est = await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', { dtype: 'fp32' });
for (const clip of process.argv.slice(2)) {
  mkdirSync(`d/${clip}`, { recursive: true });
  let lo, hi, prev;
  for (const f of readdirSync(`f/${clip}`).sort()) {
    const { predicted_depth: t } = await est(await RawImage.read(`f/${clip}/${f}`));
    const [h, w] = t.dims.slice(-2), a = Float32Array.from(t.data);
    const s = Float32Array.from(a).sort(), l = s[Math.floor(s.length * .01)], u = s[Math.floor(s.length * .99)];
    lo = lo === undefined ? l : lo * .85 + l * .15; hi = hi === undefined ? u : hi * .85 + u * .15;   // steady range, no flicker
    for (let i = 0; i < a.length; i++) { a[i] = Math.min(1, Math.max(0, (a[i] - lo) / (hi - lo))); if (prev) a[i] = a[i] * .6 + prev[i] * .4; }
    prev = a;
    writeFileSync(`d/${clip}/${f.replace('jpg', 'pgm')}`, Buffer.concat([Buffer.from(`P5\n${w} ${h}\n255\n`), Buffer.from(Uint8Array.from(a, (v) => v * 255))]));
  }
  console.log(clip, 'done');
}
