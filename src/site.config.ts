/**
 * 站点级配置：品牌名与社交链接。
 * 文案（自我介绍、导航、分类名）在 src/i18n.tsx，按语言分开维护。
 */

export const site = {
  /** 站点名与署名，出现在页头、页脚与标题里 */
  name: 'iopanda',
  links: {
    github: 'https://github.com/iopanda',
    email: '',
    linkedin: '',
  },
} as const;

/** 分类顺序即页面上的分组顺序 */
export const categories = ['ai-basics', 'architecture', 'tech-notes', 'management', 'musings'] as const;

export type CategorySlug = (typeof categories)[number];
