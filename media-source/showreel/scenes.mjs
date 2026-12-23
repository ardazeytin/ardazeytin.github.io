/** Films the 3D parts of the site frame by frame. Usage: node scenes.mjs <site address> <output folder> [scene] */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [, , site, out, only] = process.argv, FPS = 30;
const ease = (t) => t * t * (3 - 2 * t), clamp = (t) => Math.max(0, Math.min(1, t));
const stop = (id, from) => ({ id, from });
const scenes = {
  hero: { seconds: 5, video: 0.55 },
  games: { seconds: 6, ...stop('mobile-games', 0.33) },
  dreal: { seconds: 4.5, ...stop('dreal', 0.33) },
  end: { seconds: 4, end: true },
};
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
await Promise.all(Object.entries(scenes).filter(([name]) => !only || name === only).map(async ([name, scene]) => {
  mkdirSync(`${out}/${name}`, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.clock.install();
  await page.addInitScript(() => {
    window.films = [];
    const make = document.createElement.bind(document);
    document.createElement = (tag, ...rest) => { const el = make(tag, ...rest); if (tag === 'video') window.films.push(el); return el; };
  });
  await page.goto(site);
  await page.waitForSelector('html.flying');
  await page.addStyleTag({ content: '.top, .copy, .card, .results { visibility: hidden !important }' + (scene.end ? 'footer .reach, footer .direct, footer .terms, footer .end { display: none !important } footer { padding-bottom: 7rem !important } footer h2 { font-size: 17rem !important } footer .site { font: 650 4rem/1.3 var(--tall); margin-top: 1.6rem }' : '') });
  if (scene.end) await page.evaluate(() => { const h = document.querySelector('footer h2'); h.textContent = 'Arda Zeytin'; const p = document.createElement('p'); p.className = 'site'; p.textContent = 'Lead Unity engineer. Mobile, AR and VR. ardazeytin.github.io'; h.after(p); });
  const target = await page.evaluate((s) => {
    if (s.end) return document.documentElement.scrollHeight;
    if (!s.id) return 0;
    const r = document.querySelector(`article[data-stop] a[href="/work/${s.id}/"]`).closest('article').getBoundingClientRect();
    return r.top + scrollY + r.height / 2 - innerHeight / 2;
  }, { end: scene.end, id: scene.id });
  const back = scene.id ? 1080 * 1.35 * scene.from : scene.end ? 420 : 0;
  await page.evaluate((y) => scrollTo(0, y), target);
  await page.waitForTimeout(3500);
  await page.evaluate((y) => scrollTo(0, y), target - back);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); window.films.forEach((film) => film.pause()); });
  await page.clock.pauseAt(Date.now() + 2000);
  const frames = scene.seconds * FPS;
  for (let i = 0; i < frames; i++) {
    const t = i / FPS, k = i / frames;
    await page.mouse.move(960 + Math.sin(k * 3.2 - 1.2) * 620, 520 - Math.sin(k * 2.4) * 190);
    await page.evaluate(async ({ y, t }) => {
      scrollTo(0, y);
      await Promise.all(window.films.filter((film) => film.readyState > 1).map((film) => new Promise((done) => {
        const to = t % film.duration;
        if (Math.abs(film.currentTime - to) < 0.004) return done();
        film.addEventListener('seeked', done, { once: true });
        film.currentTime = to;
      })));
    }, { y: target - back * (1 - ease(clamp(t / 1.3))), t: t * (scene.video ?? 1) });
    await page.clock.runFor(1000 / FPS);
    await page.screenshot({ path: `${out}/${name}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 });
  }
  console.log(name, frames, 'frames');
}));
await browser.close();
