import { getAiChapters } from '../lib/ai';

export type ColumnStatus = 'live' | 'soon' | 'archived';

export interface ColumnStats {
  chapters: number;
  sections: number;
  articles: number;
}

export interface SiteColumn {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  description: string;
  status: ColumnStatus;
  /** 统计在构建期按内容实时计算；新增专栏时提供自己的 loader 即可。 */
  loadStats?: () => Promise<ColumnStats>;
}

export interface SiteColumnWithStats extends SiteColumn {
  stats?: ColumnStats;
}

export const columns: SiteColumn[] = [
  {
    id: 'ai',
    title: 'AI 专栏',
    subtitle: 'AI Notes',
    href: '/ai/',
    description:
      '把关于 AI 的学习笔记整理成一条可走的路径：从模型基础，到 Agent、框架、工具，最后落到正在发生的趋势项目。',
    status: 'live',
    loadStats: async () => {
      const chapters = await getAiChapters();
      return {
        chapters: chapters.length,
        sections: chapters.reduce((total, chapter) => total + chapter.sectionCount, 0),
        articles: chapters.reduce((total, chapter) => total + chapter.articleCount, 0),
      };
    },
  },
];

/** 首页 / 导航只消费这个函数，新增专栏时不需要改动渲染代码。 */
export async function getColumnsWithStats(): Promise<SiteColumnWithStats[]> {
  return Promise.all(
    columns.map(async (column) => ({
      ...column,
      stats: column.loadStats ? await column.loadStats() : undefined,
    }))
  );
}
