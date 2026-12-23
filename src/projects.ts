import { getCollection, type CollectionEntry } from 'astro:content';
import { problems } from '../scripts/translations.mjs';
import type { Lang } from './i18n';

export type Project = CollectionEntry<'projects'> & { /** The entry that holds the page text. English when there is no Turkish one yet. */ text: CollectionEntry<'projects'> | CollectionEntry<'turkish'> };

/** Lays translated texts over the English fields. Whatever is missing stays English, and so does a list
    whose length differs, because its texts could land under the wrong pictures. */
function overlay(base: any, over: any): any {
  if (over === undefined || over === null) return base;
  if (Array.isArray(over) && typeof over[0] === 'object') return over.length === base?.length ? base.map((item: any, i: number) => overlay(item, over[i])) : base;
  if (typeof over === 'object' && !Array.isArray(over)) return { ...base, ...Object.fromEntries(Object.entries(over).filter(([key]) => base?.[key] !== undefined).map(([key, value]) => [key, overlay(base[key], value)])) };
  return over;
}

const told = new Set<string>();
/** All projects in their display order, in one language. A translation can never break the site: it only prints a note. */
export async function getProjects(lang: Lang): Promise<Project[]> {
  const all = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  if (lang === 'en') return all.map((project) => ({ ...project, text: project }));
  const turkish = await getCollection('turkish');
  return all.map((project) => {
    for (const problem of problems(project.id)) {
      const note = `[Turkish] ${project.id}: ${problem}`;
      if (!told.has(note)) console.warn(note);
      told.add(note);
    }
    const text = turkish.find((entry) => entry.id === project.id);
    return text ? { ...project, data: overlay(project.data, text.data), text } : { ...project, text: project };
  });
}
