import type { APIRoute } from 'astro';
import { getAiChapters } from '../lib/ai';

export const prerender = true;

/**
 * 静态构建期输出整棵 AI 目录树，供侧栏按需 fetch。
 *
 * 字段缩写：n = number / dir，t = title，h = href，c = chapters，s = sections
 * （章 / 节 / 小节共用 s），a = articles。紧凑 JSON，不带缩进。
 */
export const GET: APIRoute = async () => {
  const chapters = await getAiChapters();

  const tree = {
    c: chapters.map((chapter) => ({
      n: String(chapter.number).padStart(2, '0'),
      t: chapter.title,
      h: chapter.url,
      s: chapter.sections.map((section) => ({
        n: section.dir,
        t: section.title,
        h: section.url,
        s: section.subsections.map((subsection) => ({
          n: subsection.dir,
          t: subsection.title,
          h: subsection.url,
          a: subsection.articles.map((article) => ({
            n: article.slug,
            t: article.title,
            h: article.url,
          })),
        })),
        a: section.directArticles.map((article) => ({
          n: article.slug,
          t: article.title,
          h: article.url,
        })),
      })),
    })),
  };

  return new Response(JSON.stringify(tree), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
