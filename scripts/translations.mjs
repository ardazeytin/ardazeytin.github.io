/** Keeps the Turkish project texts in step with the English ones.
      npm run translations                 lists what is missing or out of date
      npm run translations -- done <id>    marks a text as checked, after you updated it (or: done all)
    Each Turkish file remembers a short code of the English text it was written for. When the English changes, the codes differ. */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';

const EN = 'src/content/projects', TR = 'src/content/tr';
/** Only what a visitor reads counts. A new picture file, colour or order needs no translation. */
const TEXTS = new Set(['title', 'line', 'role', 'studio', 'client', 'platforms', 'tools', 'coverAlt', 'videos', 'games', 'panoramas', 'loops', 'screens', 'gallery', 'compare', 'links', 'by', 'released', 'alt', 'afterAlt', 'caption', 'label']);
const LISTS = ['videos', 'games', 'panoramas', 'loops', 'screens', 'gallery', 'links'];
const read = (path) => { const [, head, body] = readFileSync(path, 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/); return { data: parse(head), body: body.trim() }; };
const words = (value) => Array.isArray(value) ? value.map(words) : value && typeof value === 'object' ? Object.entries(value).filter(([key]) => TEXTS.has(key)).map(([key, item]) => [key, words(item)]) : value;
export const codeOf = (id) => { const { data, body } = read(`${EN}/${id}.mdx`); return createHash('sha1').update(JSON.stringify([words(data), body])).digest('hex').slice(0, 10); };

/** What is wrong with the Turkish text of a project, in plain words. Empty when all is well. */
export function problems(id) {
  const file = `${TR}/${id}.mdx`;
  if (!existsSync(file)) return [`no Turkish text yet, so visitors see the English one. Add ${file}`];
  const { data } = read(file), english = read(`${EN}/${id}.mdx`).data, found = [];
  for (const list of LISTS) {
    const [en, tr] = [english[list]?.length ?? 0, data[list]?.length ?? 0];
    if (en !== tr) found.push(`"${list}" has ${en} items in English and ${tr} in Turkish, so visitors see that list in English`);
  }
  if (data.english !== codeOf(id)) found.push(`the English text changed after the Turkish was written. Update ${file}, then run: npm run translations -- done ${id}`);
  return found;
}
export const ids = () => readdirSync(EN).filter((file) => file.endsWith('.mdx')).map((file) => file.slice(0, -4));

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [, , order, which] = process.argv;
  if (order === 'done') {
    const chosen = which === 'all' ? ids().filter((id) => existsSync(`${TR}/${id}.mdx`)) : [which];
    for (const id of chosen) {
      const file = `${TR}/${id}.mdx`;
      if (!id || !existsSync(file)) { console.error(`There is no ${file}`); process.exit(1); }
      const text = readFileSync(file, 'utf8').replace(/^english: .*\n/m, '');
      writeFileSync(file, text.replace(/^---\n/, `---\nenglish: "${codeOf(id)}"\n`));
      console.log(`${id}: marked as up to date`);
    }
  } else {
    const list = ids().flatMap((id) => problems(id).map((text) => `${id}: ${text}`));
    console.log(list.length ? list.join('\n') : 'All Turkish project texts are up to date.');
  }
}
