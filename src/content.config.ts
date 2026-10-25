import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const ai = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/ai' }),
  schema: z.object({
    title: z.string(),
    number: z.string(),
    chapter: z.number().int(),
    chapterTitle: z.string(),
    section: z.number().int(),
    sectionTitle: z.string(),
    subsection: z.number().int(),
    subsectionTitle: z.string(),
    group: z.string().default(''),
    // 绝大多数值是 "YYYY-MM-DD HH:mm" 字符串；YAML 会把纯日期解析成 Date，统一还原成字符串。
    created: z
      .union([z.string(), z.date()])
      .transform((value) => (typeof value === 'string' ? value : value.toISOString().slice(0, 10))),
    author: z.string(),
    tags: z.array(z.string()).default([]),
    sourceId: z.string(),
  }),
});

export const collections = { ai };
