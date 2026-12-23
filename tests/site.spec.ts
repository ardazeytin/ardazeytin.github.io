import { expect, test, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { ids, problems } from '../scripts/translations.mjs';

const projects = readdirSync('src/content/projects').map((file) => `/work/${file.replace('.mdx', '')}/`);
const english = ['/', '/work/', '/cv/', '/performance/', ...projects];
const pages = [...english, ...english.map((path) => `/tr${path}`)];

for (const path of pages) {
  for (const width of [375, 768, 1440]) {
    test(`${path} at ${width}px loads cleanly`, async ({ page }) => {
      const problems: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
      await page.setViewportSize({ width, height: 812 });
      await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      expect(problems).toEqual([]);
    });
  }
}

test('internal links and media all resolve', async ({ page, request }) => {
  const targets = new Set<string>();
  for (const path of pages) {
    await page.goto(path);
    for (const url of await page.$$eval('a[href], source[src], img[src]', (els) => els.map((el) => (el as HTMLAnchorElement).href || (el as HTMLImageElement).src))) {
      if (url.startsWith('http://localhost')) targets.add(url.split('#')[0]);
    }
  }
  for (const url of targets) expect((await request.head(url)).status(), url).toBeLessThan(400);
});

test('old addresses redirect', async ({ page }) => {
  await page.goto('/projects.html');
  await page.waitForURL('**/work/');
  await page.goto('/cv.html');
  await page.waitForURL('**/cv/');
});

test('home page flies through every project, each with a working link', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html.flying')).toHaveCount(1);
  const stops = page.locator('article[data-stop] a');
  await expect(stops).toHaveCount(7);
  await stops.nth(1).focus();
  await page.keyboard.press('Enter');
  await page.waitForURL('**/work/mobile-games/');
});

test('on a phone, project text stays clear of the picture and headset', async ({ page }) => {
  for (const [width, height] of [[390, 800], [375, 667]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('html.flying')).toHaveCount(1);
    for (const stop of await page.locator('article[data-stop]').all()) {
      const box = await stop.evaluate((el) => {
        const r = el.getBoundingClientRect();
        scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight / 2);
        const card = el.querySelector('.card')!.getBoundingClientRect();
        return { top: card.top / innerHeight, bottom: card.bottom / innerHeight };
      });
      expect(box.top).toBeGreaterThan(0.5);
      expect(box.bottom).toBeLessThanOrEqual(1);
    }
  }
});

test('every page has a JPG sharing picture', async ({ page, request }) => {
  for (const path of pages) {
    await page.goto(path);
    const image = new URL((await page.locator('meta[property="og:image"]').getAttribute('content'))!).pathname;
    const turkish = path.startsWith('/tr/'), id = path.match(/\/work\/(.+)\/$/)?.[1];
    expect(image).toBe(id ? `/cards/${turkish ? 'tr/' : ''}${id}.jpg` : turkish ? '/social-tr.jpg' : '/social.jpg');
    const reply = await request.get(image);
    expect(reply.headers()['content-type'], image).toBe('image/jpeg');
  }
});

// Written in two parts, so this public file does not give the address away either.
const mail = ['ardazeytin', 'outlook.com'].join('@');

test('the email address is in no published file', () => {
  const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((file) => file.isFile() && /\.(html|js|css|xml|json)$/.test(file.name));
  expect(files.length).toBeGreaterThan(15);
  for (const file of files) expect(readFileSync(`${file.parentPath}/${file.name}`, 'utf8').includes(mail), file.name).toBe(false);
});

test('the address appears when asked for, and on a printed CV', async ({ page }) => {
  await page.goto('/work/');
  await page.getByRole('button', { name: 'Show email address' }).click();
  await expect(page.getByRole('link', { name: mail })).toHaveAttribute('href', `mailto:${mail}`);
  await page.goto('/cv/');
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('.contact')).toContainText(mail);
});

test('contact form hands the message to the email app', async ({ page }) => {
  await page.goto('/cv/');
  const send = page.getByRole('button', { name: 'Continue in your email app' });
  await send.click();
  await expect(page.locator('form [role=status]')).toBeEmpty();
  await page.getByLabel('Your name').fill('Ada & Co');
  await page.getByLabel('Your project').fill('A VR game for Quest?');
  const asked = page.context().newCDPSession(page).then(async (cdp) => { await cdp.send('Page.enable'); return new Promise<string>((done) => cdp.on('Page.frameRequestedNavigation', (event) => done(event.url))); });
  await page.waitForTimeout(300);
  await send.click();
  expect(await asked).toBe(`mailto:${mail}?subject=Project%20enquiry%20from%20Ada%20%26%20Co&body=A%20VR%20game%20for%20Quest%3F%0A%0AAda%20%26%20Co`);
  await expect(page.locator('form [role=status]')).toContainText('should open');
});

test('home page keeps plain pictures without WebGL', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/');
  await expect(page.locator('html.flat')).toHaveCount(1);
  await expect(page.locator('html.flying')).toHaveCount(0);
  await expect(page.locator('.still img')).toBeVisible();
  await expect(page.locator('article[data-stop] img').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Discuss a project' })).toBeVisible();
});

test('reduced motion starts paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html.flying')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Play motion' })).toBeVisible();
});

test('work filter shows matching projects only', async ({ page }) => {
  await page.goto('/work/');
  await page.getByRole('button', { name: 'AR', exact: true }).click();
  await expect(page.locator('.mosaic li:visible')).toHaveCount(2);
  await expect(page.getByRole('status')).toHaveText('2 projects');
});

test('project tiles become 3D views, and go back to pictures without WebGL', async ({ page, context }) => {
  await page.goto('/work/');
  await page.locator('.mosaic li').first().scrollIntoViewIfNeeded();
  await expect(page.locator('.look.live').first()).toBeVisible();
  const flat = await context.newPage();
  await flat.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await flat.goto('/work/');
  await expect(flat.locator('html.flat')).toHaveCount(1);
  await expect(flat.locator('.look img').first()).toHaveCSS('opacity', '1');
});

test('motion can be paused, and the choice is remembered', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html.flying')).toHaveCount(1);
  await page.getByRole('button', { name: 'Pause motion' }).click();
  await page.goto('/work/');
  await expect(page.getByRole('button', { name: 'Play motion' })).toBeVisible();
});

test('trailers load from YouTube only after a click', async ({ page }) => {
  const asked: string[] = [];
  await page.route(/youtube/, (route) => { asked.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: '<title>Video</title>' }); });
  await page.goto('/work/fitxr/');
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([]);
  await page.locator('[data-video]').first().click();
  await expect(page.locator('iframe[title="FitXR Slam"]')).toBeVisible();
  expect(asked[0]).toContain('youtube-nocookie.com');
});

test('mobile games page shows five games, each with its store link', async ({ page }) => {
  await page.goto('/work/mobile-games/');
  const links = page.getByRole('link', { name: /on the App Store/ });
  await expect(links).toHaveCount(5);
  for (const href of await links.evaluateAll((els) => els.map((el) => (el as HTMLAnchorElement).href))) expect(href).toMatch(/^https:\/\/apps\.apple\.com\/us\/app\/[a-z-]+\/id\d+$/);
  const last = page.locator('.stand').last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveClass(/live/);
});

test('360° photograph turns with the arrow keys and by dragging', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/eidsvoll-1814/');
  const view = page.locator('[data-blocks="panorama"]');
  await view.scrollIntoViewIfNeeded();
  await expect(view).toHaveClass(/live/);
  await page.waitForTimeout(800);
  const before = await view.screenshot();
  await view.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(500);
  const turned = await view.screenshot();
  expect(turned.equals(before)).toBe(false);
  const box = (await view.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  expect((await view.screenshot()).equals(turned)).toBe(false);
});

test('looping clips play on screen and stop with the motion switch', async ({ page }) => {
  await page.goto('/work/kon-tiki/');
  const clip = page.locator('[data-loop]');
  await clip.scrollIntoViewIfNeeded();
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0)).toBe(true);
  await page.locator('[data-motion-toggle]').click();
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
});

test('experience, title and job lengths follow the calendar', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2030, 5, 30, 12));
  await page.goto('/cv/');
  await expect(page.locator('.lead')).toContainText('Lead Unity engineer with more than 11 years of experience');
  await expect(page.locator('article', { hasText: 'Playops' }).locator('.soft')).toHaveText('Mar 2026 – present (4 years 4 months), contract');
  await expect(page.locator('article', { hasText: 'Virtual Projects' }).locator('.soft')).toHaveText('Sep 2020 – Feb 2022 (1 year 6 months)');
  await page.clock.setFixedTime(new Date(2030, 6, 1, 12));
  await page.reload();
  await expect(page.locator('.lead')).toContainText('more than 12 years');
});

test('comparison line moves with the keyboard and by dragging', async ({ page }) => {
  await page.goto('/work/roald-amundsens-house/');
  const pair = page.locator('[data-compare]'), range = pair.locator('input');
  await pair.scrollIntoViewIfNeeded();
  await range.press('ArrowRight');
  expect(await pair.evaluate((el) => el.style.getPropertyValue('--at'))).toBe('51%');
  const box = (await pair.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 5, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(parseInt(await pair.evaluate((el) => el.style.getPropertyValue('--at')))).toBeLessThan(30);
});

test('every project picture has its own video', async ({ page, request }) => {
  await page.goto('/work/');
  // Dreal is a 3D scene of its own, without a video.
  const names = await page.locator('[data-moving][data-name]').evaluateAll((els) => [...new Set(els.map((el) => (el as HTMLElement).dataset.name!))]);
  expect(names).toHaveLength(await page.locator('[data-name]:not([data-blocks="ar"])').count());
  for (const name of names) expect((await request.head(`/media/window/${name}.mp4`)).status(), name).toBe(200);
});

test('Turkish pages stay in Turkish, and the switch leads to the same page', async ({ page }) => {
  for (const path of english) {
    await page.goto(`/tr${path}`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
    const inside = await page.$$eval('a[href^="/"]:not(.lang)', (links) => links.map((a) => a.getAttribute('href')!).filter((href) => !/\.\w+$/.test(href)));
    for (const href of inside) expect(href, `/tr${path}`).toMatch(/^\/tr\//);
    await expect(page.locator('a.lang')).toHaveAttribute('href', path);
    await expect(page.locator(`link[hreflang="en"]`)).toHaveAttribute('href', new RegExp(`github\\.io${path}$`));
    await page.goto(path);
    await expect(page.locator('a.lang')).toHaveAttribute('href', `/tr${path}`);
    expect(await page.locator('h1').innerText()).not.toBe('');
  }
});

test('Turkish form and motion button speak Turkish', async ({ page }) => {
  await page.goto('/tr/cv/');
  await expect(page.locator('[data-motion-toggle]')).toContainText('Hareketi durdur');
  await page.locator('[data-motion-toggle]').click();
  await expect(page.locator('[data-motion-toggle]')).toContainText('Hareketi başlat');
  await expect(page.locator('main')).toContainText(/\d+ yıl/);
});

test('the showreel is on the site', async ({ request, page }) => {
  await page.goto('/work/');
  const reply = await request.head((await page.locator('a.reel').getAttribute('href'))!);
  expect(reply.headers()['content-type']).toBe('video/mp4');
});

test('the whole menu fits on the smallest phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/work/', '/tr/work/']) {
    await page.goto(path);
    const box = (await page.locator('[data-motion-toggle]').boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
});

test('English is the default, whatever the browser prefers', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'tr-TR' });
  const page = await context.newPage();
  await page.goto('http://localhost:4322/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(new URL(page.url()).pathname).toBe('/');
  await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute('href', 'https://ardazeytin.github.io/');
  await context.close();
});

test('Turkish texts are up to date with the English ones', () => {
  for (const id of ids()) expect(problems(id), id).toEqual([]);
});

test('Dreal is shown as a live 3D scene', async ({ page }) => {
  await page.goto('/work/dreal/');
  await expect(page.locator('[data-blocks="ar"].live canvas').first()).toBeVisible();
});

const demo = async (page: Page, name: string) => {
  await page.goto('/');
  const card = page.locator(`[data-demo="${name}"]`);
  await card.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(card.locator('.stage.live canvas')).toBeVisible();
  return card;
};
test('the tower game can be played', async ({ page }) => {
  const card = await demo(page, 'stack');
  await card.getByRole('button').click();
  await expect(card.getByRole('button')).toHaveText('Drop');
  // Dropped without aiming, the game soon ends and offers another round.
  await expect(async () => { await card.locator('.stage').click(); await expect(card.getByRole('button')).toHaveText('Play again', { timeout: 100 }); }).toPass({ intervals: [120] });
});
test('the saber follows the pointer and cuts boxes', async ({ page }) => {
  const card = await demo(page, 'saber'), box = (await card.locator('.stage').boundingBox())!;
  await expect(async () => {
    for (let i = 0; i < 12; i++) await page.mouse.move(box.x + box.width * (0.5 + 0.28 * Math.sin(i)), box.y + box.height * (i % 2 ? 0.42 : 0.62), { steps: 3 });
    expect(Number(await card.locator('[data-out="cut"]').textContent())).toBeGreaterThan(0);
  }).toPass();
});
test('the performance demo measures both ways of drawing', async ({ page }) => {
  const card = await demo(page, 'batch');
  await card.getByRole('button', { name: 'One by one' }).click();
  await expect(card.locator('[data-out="apart-calls"]')).toHaveText(/^[\d,]{3,}$/);
  await card.getByRole('button', { name: 'In one batch' }).click();
  await expect(card.locator('[data-out="together-calls"]')).toHaveText('1');
  await expect(card.locator('[data-out="together-ms"]')).toHaveText(/^\d+\.\d\d ms$/);
});
test('the team builds what is asked, also when motion is paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const card = await demo(page, 'crew');
  await expect(card.locator('[data-out="progress"]')).toHaveText('100%');
  await card.getByRole('button', { name: 'Rocket' }).click();
  await expect(card.getByRole('button', { name: 'Rocket' })).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-out="progress"]')).toHaveText(/^[1-9]\d?%$/);
});

test('on a phone, each demo and its controls fit on one screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  for (const path of ['/', '/tr/']) {
    await page.goto(path);
    for (const card of await page.locator('[data-demo]').all()) {
      const top = (await card.locator('.stage').boundingBox())!, controls = (await card.locator('.try').boundingBox())!;
      expect(controls.y + controls.height - top.y, `${path} ${await card.getAttribute('data-demo')}`).toBeLessThan(664);
    }
  }
});
