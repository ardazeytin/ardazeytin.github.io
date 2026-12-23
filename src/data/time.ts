import type { Lang } from '../i18n';

/** Dates are written as 'YYYY-MM'. Everything shown about time is worked out from them. */
const names = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'] };
const index = (month: string) => { const [y, m] = month.split('-').map(Number); return y * 12 + m - 1; };
const today = () => { const d = new Date(); return d.getFullYear() * 12 + d.getMonth(); };
const count = (n: number, en: string, tr: string, lang: Lang) => lang === 'tr' ? `${n} ${tr}` : `${n} ${en}${n === 1 ? '' : 's'}`;

/** Full years that have passed since a month. */
export const yearsSince = (start: string) => Math.floor((today() - index(start)) / 12);

/** Length of a job, counting its first and last month, as LinkedIn does: '1 year 6 months'. */
export const lengthOf = (start: string, end?: string, lang: Lang = 'en') => {
  const months = (end ? index(end) : today()) - index(start) + 1;
  const years = Math.floor(months / 12), rest = months % 12;
  return [years && count(years, 'year', 'yıl', lang), rest && count(rest, 'month', 'ay', lang)].filter(Boolean).join(' ');
};

const label = (month: string, lang: Lang) => `${names[lang][Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
/** 'Mar 2022 – Oct 2025', 'Mar 2026 – present' or 'Aug 2016'. */
export const period = (start: string, end?: string, lang: Lang = 'en') => start === end ? label(start, lang) : `${label(start, lang)} – ${end ? label(end, lang) : lang === 'tr' ? 'bugün' : 'present'}`;
/** '2022–2025', '2026–now' or '2017'. */
export const yearRange = (start: string, end?: string, lang: Lang = 'en') => {
  const from = start.slice(0, 4), to = end ? end.slice(0, 4) : lang === 'tr' ? 'bugün' : 'now';
  return from === to ? from : `${from}–${to}`;
};
