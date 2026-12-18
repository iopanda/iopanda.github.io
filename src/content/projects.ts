import type { Locale } from '../i18n';

type Localized = Record<Locale, string>;

export type Project = {
  slug: string;
  name: string;
  /** GitHub 上的 owner/repo */
  repo: string;
  /** 可选的线上地址或文档地址 */
  url?: string;
  /** 一句话说清它是什么 */
  tagline: Localized;
  /** 两三句说明它解决什么问题 */
  description: Localized;
  tags: Record<Locale, string[]>;
  /** 截图，放在 public/media/projects/ 下 */
  cover: string;
  coverAlt: Localized;
  year?: string;
};

/**
 * 新增项目：复制一段，改 slug / name / repo / tagline / description，
 * 把截图放进 public/media/projects/，然后按顺序放进 projects 数组即可。
 * tagline / description / tags 两种语言都要写 —— 页面按当前语言取。
 */
export const projects: Project[] = [];

export const projectBySlug = new Map(projects.map((project) => [project.slug, project]));
