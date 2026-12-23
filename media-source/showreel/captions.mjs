/** Draws the captions of the showreel with the site's own type, as transparent pictures. Usage: node captions.mjs <site address> <output folder> */
import { chromium } from '@playwright/test';
const [, , site, out] = process.argv;
const captions = {
  hero: ['Arda Zeytin', 'Lead Unity engineer for mobile, AR and VR', '', 'big'],
  fitxr: ['FitXR', 'Senior Unity Engineer, 2022–2025', 'Film: FitXR'],
  games: ['Mobile games', 'Lead Engineer at Virtual Projects, 2021–2022', 'Five iOS games, made by the teams I led', 'right'],
  amundsen: ['Roald Amundsen’s House', 'VR Developer at Glitch Studios, 2020', ''],
  dreal: ['Dreal', 'Lead Engineer at Virtual Projects, 2021', 'Mobile AR', 'right'],
  canoe: ['Canoe VR', 'Developer at Codemodeon, 2018–2019', 'A real kayak and paddles with sensors'],
  kontiki: ['Kon-Tiki VR', 'VR Developer at Glitch Studios, 2019', ''],
  beatmodeon: ['Beatmodeon', 'Developer at Codemodeon, 2019', ''],
  delta: ['Delta Digital Exhibition', 'VR Developer at Glitch Studios, 2020', 'Runs in a web browser'],
  selpak: ['Selpak Professional VR', 'Developer at Codemodeon, 2019', ''],
  eidsvoll: ['Eidsvoll 1814', 'VR Developer at Glitch Studios, 2019–2020', ''],
};
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`${site}404.html`);
for (const [name, [title, line, note, kind = '']] of Object.entries(captions)) {
  await page.evaluate(({ title, line, note, kind }) => {
    document.documentElement.style.background = 'transparent';
    document.body.style.cssText = 'background:transparent;overflow:hidden;height:1080px;position:relative';
    document.body.innerHTML = `<style>.shade{position:absolute;inset:0;background:linear-gradient(15deg,#0d0e10e8 6%,#0d0e10a0 24%,#0d0e1000 48%)}.right .shade{display:none}
      .text{position:absolute;left:96px;bottom:84px}.right .text{left:1090px;bottom:330px;width:760px}.bar{width:104px;height:13px;background:#ff5b1e;margin-bottom:28px}
      h1{font-size:128px}.big h1{font-size:230px}p{font-size:38px;line-height:1.3;font-weight:650;margin:22px 0 0}.big p{font-size:54px}.note{font-size:30px;font-weight:450;margin-top:4px;color:#c9d0d4}</style>
      <div class="${kind}"><div class="shade"></div><div class="text"><div class="bar"></div><h1></h1><p class="line"></p><p class="note"></p></div></div>`;
    document.querySelector('h1').textContent = title; document.querySelector('.line').textContent = line; document.querySelector('.note').textContent = note;
    return document.fonts.ready.then(() => {});
  }, { title, line, note, kind });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/caption-${name}.png`, omitBackground: true });
}
await browser.close();
