import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      line: z.string(),
      order: z.number(),
      years: z.string(),
      role: z.string(),
      studio: z.string(),
      client: z.string().optional(),
      kinds: z.array(z.enum(['VR', 'AR', 'Mobile', 'Web'])).min(1),
      platforms: z.array(z.string()).min(1),
      tools: z.array(z.string()).min(1),
      /** What the project is shown on: a large view to look into, a phone, or a phone held up to a real place. */
      device: z.enum(['screen', 'phone', 'ar']).default('screen'),
      cover: image(),
      coverAlt: z.string(),
      /** File in public/media/window, without extension. For a screen it holds the picture above its depth. */
      media: z.string(),
      /** Colour of the light this project throws on its surroundings. */
      tint: z.string(),
      /** True when that file also exists as a short video. */
      moving: z.boolean().default(false),
      /** Which part stays visible when the picture is cropped sideways: 0 is left, 100 is right. */
      focus: z.number().min(0).max(100).default(50),
      /** Full film in public/media/film, without extension. */
      film: z.string().optional(),
      filmPoster: image().optional(),
      /** Official videos on YouTube, by id, with the channel that published them. */
      videos: z.array(z.object({ still: image().optional(), id: z.string(), title: z.string(), by: z.string() })).default([]),
      /** Separate games shown together on one page, each with its own phone screen in public/media/window. */
      games: z.array(z.object({ title: z.string(), line: z.string(), released: z.string(), href: z.url(), media: z.string(), cover: image(), tint: z.string(), shots: z.array(image()).default([]) })).default([]),
      /** 360° pictures to look around in: the flat picture, and the file in public/media/window. `tilt` is how far up and down one can look, in radians. */
      panoramas: z.array(z.object({ src: image(), file: z.string(), alt: z.string(), caption: z.string(), turn: z.number().default(0), tilt: z.number().default(1.1) })).default([]),
      /** Two pictures of the same view, with a line to drag between them. */
      compare: z.object({ before: image(), after: image(), alt: z.string(), afterAlt: z.string(), caption: z.string() }).optional(),
      /** Short silent clips in public/media/loop, without extension. */
      loops: z.array(z.object({ file: z.string(), alt: z.string(), caption: z.string(), width: z.number(), height: z.number() })).default([]),
      /** Small phone screenshots shown in a row. */
      screens: z.array(z.object({ src: image(), alt: z.string(), caption: z.string() })).default([]),
      links: z.array(z.object({ label: z.string(), href: z.url() })).default([]),
      gallery: z.array(z.object({ src: image(), alt: z.string(), caption: z.string() })).default([]),
    }),
});

/** Turkish texts for the same projects. Everything not listed here, such as pictures and dates, comes from the English entry. */
const shot = z.object({ alt: z.string(), caption: z.string() }).strict();
const turkish = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/tr' }),
  schema: z.object({
    /** Code of the English text this was written for, set by `npm run translations -- done`. */ english: z.string().optional(),
    title: z.string().optional(), line: z.string().optional(), role: z.string().optional(), studio: z.string().optional(), client: z.string().optional(),
    platforms: z.array(z.string()).optional(), tools: z.array(z.string()).optional(), coverAlt: z.string().optional(),
    videos: z.array(z.object({ title: z.string().optional(), by: z.string() }).strict()).optional(),
    games: z.array(z.object({ line: z.string(), released: z.string() }).strict()).optional(),
    panoramas: z.array(shot).optional(), loops: z.array(shot).optional(), screens: z.array(shot).optional(), gallery: z.array(shot).optional(),
    compare: z.object({ alt: z.string(), afterAlt: z.string(), caption: z.string() }).strict().optional(),
    links: z.array(z.object({ label: z.string() }).strict()).optional(),
  }).strict(),
});

export const collections = { projects, turkish };
