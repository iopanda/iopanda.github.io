/**
 * 站点级配置：品牌、导航文案、分类、社交链接。
 * 换名字 / 换链接只改这个文件，页面不用动。
 */

export const site = {
  /** 站点名与署名，出现在页头、页脚与标题里 */
  name: 'iopanda',
  /** 一句话定位，放在主页姓名下面 */
  role: '工程师，写系统，也写文字',
  /** 主页大标题下方的一段自我介绍（可多段，每段一句） */
  intro: [
    '我在东京做后端与基础设施，日常和分布式系统、数据库、AI 应用打交道。',
    '这里记录我学习与做事的过程：读过的、写过的、以及想明白的。',
  ],
  location: 'Tokyo',
  links: {
    github: 'https://github.com/iopanda',
    email: '',
  },
} as const;

/**
 * 三个入口的文案。命名思路：
 *   手记 —— 博客。比「博客」轻，强调是一手记录而非出版物。
 *   造物 —— 开源项目。自己动手做出来的东西，比「作品集」不端着。
 *   源码 —— GitHub。直白说明这里通向代码，而不是又一个列表页。
 */
export const nav = [
  { label: '手记', to: '/blog' },
  { label: '造物', to: '/projects' },
  { label: '源码', href: 'https://github.com/iopanda' },
] as const;

export const categories = [
  {
    slug: 'ai-basics',
    name: 'AI 基础',
    blurb: '模型、训练、推理与那些绕不开的原理。',
  },
  {
    slug: 'architecture',
    name: '架构方法',
    blurb: '系统怎么拆、怎么连、怎么在真实世界里活下来。',
  },
  {
    slug: 'management',
    name: '企业管理',
    blurb: '组织、流程、决策，以及技术之外的部分。',
  },
  {
    slug: 'musings',
    name: '碎碎念',
    blurb: '不成体系的观察，随手记下。',
  },
] as const;

export type Category = (typeof categories)[number];
export type CategorySlug = Category['slug'];

export const categoryBySlug = new Map<string, Category>(categories.map((c) => [c.slug, c]));

export const categoryByName = new Map<string, Category>(categories.map((c) => [c.name, c]));
