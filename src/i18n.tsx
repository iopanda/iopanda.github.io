/**
 * 全站文案的唯一来源（中 / 英）。
 *
 * 这里没有运行时翻译：两种语言的文案都在构建时打进产物，
 * 由路由前缀区分 —— `/` 是中文，`/en` 是英文。
 * 新增语言：在 Locale 里加一项，再把两个记录补齐即可。
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { CategorySlug } from './site.config';

export type Locale = 'zh' | 'en';

export const LOCALES: Locale[] = ['zh', 'en'];

export const localeHtmlLang: Record<Locale, string> = {
  zh: 'zh-CN',
  en: 'en',
};

type CategoryCopy = { name: string; blurb: string };

type Strings = {
  /** 语言切换按钮上显示的「另一种语言」的名字 */
  switchTo: string;
  switchHint: string;
  langAria: string;
  skip: string;
  navAria: string;
  nav: { blog: string; projects: string; graph: string; source: string };
  toc: string;
  role: string;
  location: string;
  intro: [string, string, string];
  introTail: { lead: string; mid: string; tail: string; blog?: string; projects?: string };
  homeLinks: { writing: string; making: string; code: string; ai: string };
  siteMap: string;
  crumbs: { home: string; aria: string };
  latest: string;
  works: string;
  viewAll: string;
  blog: {
    kicker: string;
    title: string;
    lede: (count: number) => string;
    all: string;
    filtersAria: string;
    empty: string;
    latest: string;
  };
  post: {
    minutes: (count: number) => string;
    back: string;
    prev: string;
    next: string;
    onlyZh: string;
    readZh: string;
    missing: { kicker: string; title: string; lede: string; back: string };
  };
  section: {
    articles: (count: number) => string;
    subsections: (count: number) => string;
    keywords: string;
  };
  projects: {
    kicker: string;
    title: string;
    ledeBefore: string;
    ledeAfter: string;
    empty: string;
    visit: string;
  };
  graph: {
    kicker: string;
    title: string;
    lede: (posts: number, tags: number) => string;
    hint: string;
    reset: string;
    fullscreen: string;
    exitFullscreen: string;
    legend: { post: string; tag: string };
    aria: string;
    local: string;
    localHint: string;
    teaser: string;
    open: string;
    expand: string;
    close: string;
    fullGraph: string;
  };
  notFound: { kicker: string; title: string; lede: string; home: string; blog: string };
  footer: {
    location: string;
    time: string;
    code: string;
    content: string;
    contentLine: (posts: number, projects: number) => string;
    theme: string;
    hints: { system: string; light: string; dark: string };
  };
  categories: Record<CategorySlug, CategoryCopy>;
};

export const strings: Record<Locale, Strings> = {
  zh: {
    switchTo: 'English',
    switchHint: '切换到英文版',
    langAria: '语言',
    skip: '跳到正文',
    navAria: '主导航',
    nav: { blog: '手记', projects: '造物', graph: '图谱', source: '源码' },
    toc: '目录',
    role: '工程师，写系统，也写文字',
    location: '东京',
    intro: [
      '这里是我的个人站点。公众号上发过的文章都会同步一份到这里，按主题归好，配图也在——想找旧文的时候，不用再一页一页往下划。',
      '内容大体分五类：AI 基础是四百多篇每日笔记整理出来的，技术手记把一个技术问题讲透，架构方法聊系统怎么拆、怎么连，企业管理写带团队、做产品，碎碎念装剩下的一切。还有一张图谱，把文章和标签织成网，算是我这些年思考轨迹的一张地图。最近写的，多是 AI 实战前沿的探索。',
      '至于作者本人：古法编程爱好者、囤书爱好者、GTA 旅游观光大使。',
    ],
    introTail: { lead: '想读文章去', mid: '，想看我动手做了什么去', tail: '。' },
    homeLinks: { writing: '手记', making: '造物', code: '源码', ai: 'AI 基础' },
    siteMap: '站点地图',
    crumbs: { home: '首页', aria: '面包屑' },
    latest: '最新手记',
    works: '造物',
    viewAll: '全部',
    blog: {
      kicker: 'writing',
      title: '手记',
      lede: (count) => `${count} 篇，按时间倒序。`,
      all: '全部',
      filtersAria: '按分类筛选',
      empty: '这一栏还空着。',
      latest: '最新十篇',
    },
    post: {
      minutes: (count) => `${count} 分钟阅读`,
      back: '全部手记',
      prev: '上一篇',
      next: '下一篇',
      onlyZh: '这篇还没有英文版，先显示中文原文。',
      readZh: '读中文版',
      missing: {
        kicker: '404',
        title: '没有这篇手记',
        lede: '可能是链接写错了，也可能它还在草稿里。',
        back: '回到手记列表',
      },
    },
    section: {
      articles: (count) => `${count} 篇`,
      subsections: (count) => `${count} 个栏目`,
      keywords: '关键词',
    },
    projects: {
      kicker: 'making',
      title: '造物',
      ledeBefore: '代码在 ',
      ledeAfter: ' 上。',
      empty: '正在打磨中，敬请期待。',
      visit: '查看',
    },
    graph: {
      kicker: 'graph',
      title: '图谱',
      lede: (posts, tags) => `${posts} 篇手记、${tags} 个标签。`,
      hint: '拖动节点 · 滚轮缩放 · 点圆点打开',
      reset: '重新排布',
      fullscreen: '全屏',
      exitFullscreen: '退出全屏',
      legend: { post: '手记', tag: '标签' },
      aria: '知识图谱：手记与标签之间的关联',
      local: '本地图谱',
      localHint: '这一篇、它的标签，加上共享标签的手记；点节点就能跳过去。',
      teaser: '知识图谱',
      open: '打开完整图谱',
      expand: '点开大图，可拖动',
      close: '关闭',
      fullGraph: '全站图谱',
    },
    notFound: {
      kicker: 'error',
      title: '这一页不存在',
      lede: '地址可能打错了，或者内容已经搬走。',
      home: '回首页',
      blog: '看手记',
    },
    footer: {
      location: '位置',
      time: '时间',
      code: '代码',
      content: '内容',
      contentLine: (posts, projects) => `${posts} 篇手记 · ${projects} 件造物`,
      theme: '主题',
      hints: { system: '跟随系统', light: '明亮', dark: '黑暗' },
    },
    categories: {
      'ai-basics': { name: 'AI 基础', blurb: '模型、训练、推理与那些绕不开的原理。' },
      architecture: { name: '架构方法', blurb: '系统怎么拆、怎么连、怎么在真实世界里活下来。' },
      'tech-notes': { name: '技术手记', blurb: '把一个技术问题讲清楚。' },
      management: { name: '企业管理', blurb: '带团队、做产品、管项目。' },
      musings: { name: '碎碎念', blurb: '不成体系的观察，随手记下。' },
    },
  },

  en: {
    switchTo: '中文',
    switchHint: 'Read this site in Chinese',
    langAria: 'Language',
    skip: 'Skip to content',
    navAria: 'Main',
    nav: { blog: 'Writing', projects: 'Making', graph: 'Graph', source: 'Code' },
    toc: 'Contents',
    role: 'Engineer — systems by day, sentences by night',
    location: 'Tokyo',
    intro: [
      'This is my personal site. Everything I publish on my WeChat account is mirrored here, filed by topic with its images — so old posts can actually be found again.',
      'Five sections, roughly: AI basics (400-plus reorganized daily notes), tech notes that take one problem apart properly, architecture methods, notes on running teams and products, and musings for everything else. There is also a graph that weaves posts and tags into a web — a map of how my thinking connects. Lately, most of it explores the frontier of practical AI.',
      'As for the author: old-school programming enthusiast, compulsive book hoarder, and GTA sightseeing ambassador.',
    ],
    introTail: {
      lead: 'For reading, head to the ',
      mid: '; for things I have made, the ',
      tail: '.',
      blog: 'journal',
      projects: 'workshop',
    },
    homeLinks: { writing: 'Writing', making: 'Making', code: 'Code', ai: 'AI basics' },
    siteMap: 'Site map',
    crumbs: { home: 'Home', aria: 'Breadcrumb' },
    latest: 'Latest notes',
    works: 'Making',
    viewAll: 'All',
    blog: {
      kicker: 'writing',
      title: 'Writing',
      lede: (count) => `${count} pieces, newest first.`,
      all: 'All',
      filtersAria: 'Filter by category',
      empty: 'Nothing here yet.',
      latest: 'Latest ten',
    },
    post: {
      minutes: (count) => `${count} min read`,
      back: 'All writing',
      prev: 'Previous',
      next: 'Next',
      onlyZh: 'This note has not been translated yet — showing the Chinese original.',
      readZh: 'Read the Chinese version',
      missing: {
        kicker: '404',
        title: 'No such note',
        lede: 'The link may be wrong, or the note is still a draft.',
        back: 'Back to writing',
      },
    },
    section: {
      articles: (count) => `${count} notes`,
      subsections: (count) => `${count} sections`,
      keywords: 'Keywords',
    },
    projects: {
      kicker: 'making',
      title: 'Making',
      ledeBefore: 'Code lives on ',
      ledeAfter: '.',
      empty: 'In the workshop — coming soon.',
      visit: 'Visit',
    },
    graph: {
      kicker: 'graph',
      title: 'Graph',
      lede: (posts, tags) => `${posts} notes, ${tags} tags.`,
      hint: 'Drag nodes · scroll to zoom · click a dot to open',
      reset: 'Re-layout',
      fullscreen: 'Full screen',
      exitFullscreen: 'Exit full screen',
      legend: { post: 'Notes', tag: 'Tags' },
      aria: 'Knowledge graph of notes and tags',
      local: 'Local graph',
      localHint: 'This note, its tags, and the notes that share them. Click a node to jump.',
      teaser: 'Knowledge graph',
      open: 'Open the full graph',
      expand: 'Open the big, draggable graph',
      close: 'Close',
      fullGraph: 'Whole site',
    },
    notFound: {
      kicker: 'error',
      title: 'This page does not exist',
      lede: 'The address may be mistyped, or the content has moved.',
      home: 'Home',
      blog: 'Writing',
    },
    footer: {
      location: 'Location',
      time: 'Time',
      code: 'Code',
      content: 'Content',
      contentLine: (posts, projects) => `${posts} notes · ${projects} projects`,
      theme: 'Theme',
      hints: { system: 'Follow the system', light: 'Light', dark: 'Dark' },
    },
    categories: {
      'ai-basics': { name: 'AI Basics', blurb: 'Models, training, inference, and the parts you cannot skip.' },
      architecture: {
        name: 'Architecture',
        blurb: 'How systems split, connect, and survive contact with reality.',
      },
      'tech-notes': { name: 'Tech Notes', blurb: 'Making a technical problem clear.' },
      management: { name: 'Management', blurb: 'Leading teams, building products, shipping projects.' },
      musings: { name: 'Musings', blurb: 'Unsystematic observations, written down before they fade.' },
    },
  },
};

const LocaleContext = createContext<Locale>('zh');

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** 取当前语言的文案 */
export function useStrings(): Strings {
  return strings[useLocale()];
}

/** 给站内路径加上语言前缀：/blog → /en/blog */
export function localize(path: string, locale: Locale): string {
  if (locale === 'zh') return path;
  return path === '/' ? '/en' : `/en${path}`;
}

/** 在两种语言之间切换，保留当前页面 */
export function switchLocalePath(pathname: string, target: Locale): string {
  const bare = pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  return localize(bare, target);
}

/** 同一路径的另一种语言版本，用于 hreflang 与语言切换 */
export function alternatePath(pathname: string): { zh: string; en: string } {
  const bare = pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  return { zh: bare, en: localize(bare, 'en') };
}

const enDate = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export function formatDate(iso: string, locale: Locale): string {
  if (locale === 'en') return enDate.format(new Date(`${iso}T00:00:00Z`));
  const [year, month, day] = iso.split('-');
  return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}

export { strings as allStrings };
