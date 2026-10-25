import type { APIRoute } from 'astro';
import { getAiGraph } from '../lib/ai-graph';

export const prerender = true;

/** 静态构建期生成 `/ai-graph.json`，供关系图页面 fetch。 */
export const GET: APIRoute = async () => {
  const graph = await getAiGraph();
  return new Response(JSON.stringify(graph), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
