/** Makes the 1200x630 JPG shown when a page is shared: one per project and language, and the home pages'. Run `npm run build` first, then `npm run cards`, then build again. */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const port = 4323, site = `http://localhost:${port}`;
const server = spawn('npx', ['astro', 'preview', '--port', String(port), '--ignore-lock'], { stdio: 'ignore', detached: true });
try {
  for (let i = 0; i < 50; i++) { if (await fetch(site).then((r) => r.ok, () => false)) break; await new Promise((done) => setTimeout(done, 200)); }
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${site}/404.html`);
  mkdirSync('public/cards/tr', { recursive: true });
  const read = (path) => { const text = readFileSync(path, 'utf8'); return (name) => text.match(new RegExp(`^${name}: *["']?(.*?)["']? *$`, 'm'))?.[1]; };
  for (const lang of ['en', 'tr']) for (const file of readdirSync('src/content/projects')) {
    const english = read(`src/content/projects/${file}`), turkish = lang === 'tr' ? read(`src/content/tr/${file}`) : () => undefined;
    const field = (name) => turkish(name) ?? english(name) ?? '';
    await page.evaluate((lang) => { document.documentElement.lang = lang; }, lang);
    await page.evaluate(async ({ title, line, role, media, phone }) => {
      document.body.innerHTML = `<style>
        body { width: 1200px; height: 630px; overflow: hidden; background: #17191c; position: relative; }
        .shot { position: absolute; background: url(/media/window/${media}.jpg) top / 100% auto; }
        .wide { inset: 0 0 0 auto; width: 1120px; } .wide::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, #17191c 4%, #17191ce0 34%, #17191c30 72%, #17191c00); }
        .phone { right: 110px; top: 45px; width: 330px; height: 636px; border: 11px solid #0c0d0f; border-bottom: 0; border-radius: 48px 48px 0 0; box-shadow: 0 0 0 3px #8d979d; }
        .text { position: absolute; left: 60px; bottom: 56px; width: 640px; }
        h1 { font-size: 118px; } p { font-size: 33px; line-height: 1.25; margin: 20px 0 0; max-width: 520px; } .by { font-size: 25px; font-weight: 650; }
        .bar { width: 76px; height: 11px; background: #ff5b1e; margin-bottom: 28px; }</style>
        <div class="shot ${phone ? 'phone' : 'wide'}"></div><div class="text"><div class="bar"></div><h1></h1><p class="line"></p><p class="by"></p></div>`;
      document.querySelector('h1').textContent = title;
      document.querySelector('.line').textContent = line;
      document.querySelector('.by').textContent = `Arda Zeytin, ${role}`;
      const picture = new Image();
      picture.src = `/media/window/${media}.jpg`;
      await Promise.all([picture.decode(), ...[...document.images].map((image) => image.decode()), document.fonts.ready]);
    }, { title: field('title'), line: field('line'), role: field('role'), media: field('media'), phone: field('device') === 'phone' });
    await page.screenshot({ path: `public/cards/${lang === 'tr' ? 'tr/' : ''}${file.replace('.mdx', '.jpg')}`, type: 'jpeg', quality: 86 });
  }
  for (const [path, name] of [['/', 'social'], ['/tr/', 'social-tr']]) {
    await page.goto(site + path);
    await page.waitForSelector('html.flying');
    await page.waitForTimeout(4000);
    await page.addStyleTag({ content: '.row, .top nav { visibility: hidden }' });
    await page.screenshot({ path: `public/${name}.jpg`, type: 'jpeg', quality: 86 });
  }
  await browser.close();
} finally { process.kill(-server.pid); }
