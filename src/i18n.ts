/** English lives at / and is the default, Turkish at /tr/. Texts are written as pairs where they are used: t('Work', 'Projeler').
    Without the second text, Turkish pages show the English one. See TRANSLATIONS.md. */
export type Lang = 'en' | 'tr';
export const langOf = (locale: string | undefined): Lang => locale === 'tr' ? 'tr' : 'en';
export const texts = (locale: string | undefined) => <T,>(en: T, tr?: T): T => langOf(locale) === 'tr' ? tr ?? en : en;
/** The address of a page in the visitor's language. */
export const paths = (locale: string | undefined) => (path: string) => langOf(locale) === 'tr' ? `/tr${path}` : path;
/** The same page in the other language. */
export const otherPath = (path: string) => /^\/tr(\/|$)/.test(path) ? path.slice(3) || '/' : `/tr${path}`;
