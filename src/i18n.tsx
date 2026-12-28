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

export type AboutPart = string | { to: string; label: string };

export type AboutBlock =
  | { kind: 'p'; parts: AboutPart[] }
  | { kind: 'h2'; text: string }
  | { kind: 'list'; items: { lead: string; parts: AboutPart[] }[] };

type Strings = {
  /** 语言切换按钮上显示的「另一种语言」的名字 */
  switchTo: string;
  switchHint: string;
  langAria: string;
  skip: string;
  navAria: string;
  nav: { blog: string; projects: string; graph: string; about: string; source: string };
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
  about: {
    kicker: string;
    title: string;
    description: string;
    blocks: AboutBlock[];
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
    nav: { blog: '手记', projects: '造物', graph: '图谱', about: '关于', source: '源码' },
    toc: '目录',
    role: '古法编程爱好者 · AI 探索大师 · GTA 旅游观光大使',
    location: '东京',
    intro: [
      '这是我的个人站点，也是一个长期维护的知识仓库。公众号上写过的文章都会同步收录到这里，保留原文和配图——旧文章在公众号里很难找，有些思考也值得反复整理、补充和沉淀。',
      '内容分五类：AI 基础是四百多篇每日笔记整理出来的，技术手记拆解具体问题，架构方法聊系统怎么拆、怎么连，企业管理绕不开人，碎碎念装剩下的一切。还有一张知识图谱，把文章、主题和标签关联起来。最近注意力更多放在 AI 上，尤其是它在真实业务里的落地。',
      '作者是个喜欢折腾技术的人，也喜欢买书囤书，至于读完多少，那是另一回事。不太确定这里最终会变成什么样子，没关系，慢慢来。',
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
    about: {
      kicker: 'about',
      title: '关于这里',
      description: '关于这个站点：它是什么、这里有什么、关于作者，以及从哪里开始。',
      blocks: [
        { kind: 'p', parts: ['这是我的个人站点，也是一个长期维护的知识仓库。'] },
        {
          kind: 'p',
          parts: [
            '平时会在公众号上写一些文章，涉及技术、架构、产品、管理，以及各种不太容易归类的思考。写过的东西，如果只留在公众号里，总觉得有些可惜。一方面，旧文章很难找；另一方面，很多知识和思考本来就值得反复整理、补充和沉淀。',
          ],
        },
        { kind: 'p', parts: ['所以有了这个站点。'] },
        {
          kind: 'p',
          parts: [
            '这里会同步收录公众号发布过的文章，尽可能保留原文、配图和完整的阅读体验。同时，也会放一些不适合写成公众号文章的东西。它不只是一个文章的备份站，更像是一个持续生长的个人知识库。希望若干年后再回头看，还能找到当时思考问题的方式，也能看看自己究竟走了多远。',
          ],
        },
        { kind: 'h2', text: '这里有什么？' },
        { kind: 'p', parts: ['目前，内容主要分为几个方向：'] },
        {
          kind: 'list',
          items: [
            {
              lead: '技术手记',
              parts: [
                '：记录技术实践，拆解具体问题。既有基础知识，也有一些踩坑经验。比起罗列概念，我更喜欢把一个问题的来龙去脉弄明白。',
              ],
            },
            {
              lead: '架构方法',
              parts: [
                '：关于系统设计、软件架构、技术选型，以及复杂系统如何拆解、组织和协作。关注的不只是技术本身，还有技术背后的取舍。',
              ],
            },
            {
              lead: '企业管理',
              parts: [
                '：关于团队、组织、产品和管理的一些观察与实践。技术最终是由人创造、使用和维护的，所以有些问题，终究绕不开人。',
              ],
            },
            {
              lead: '碎碎念',
              parts: [
                '：一个不太讲分类的地方。可能是某个突然冒出来的想法，也可能是对一件事情的观察、质疑，或者纯粹想把脑子里的东西写下来。',
              ],
            },
          ],
        },
        { kind: 'p', parts: ['除此之外，还有一张持续更新的知识图谱。'] },
        {
          kind: 'p',
          parts: [
            '它把文章、主题和标签关联起来。你可以从一篇文章出发，沿着相关概念继续探索，也可以从一个主题反过来寻找所有相关内容。比起一份简单的目录，我更希望它能呈现不同知识之间的联系，以及这些年思考逐渐形成的脉络。',
          ],
        },
        {
          kind: 'p',
          parts: [
            '最近一段时间，我的注意力更多放在 AI 上。尤其是 AI 在真实业务场景中的应用、工程实践、自动化，以及它可能给软件开发和企业运作方式带来的改变。这部分内容还在持续探索和积累中。',
          ],
        },
        { kind: 'h2', text: '关于作者' },
        { kind: 'p', parts: ['一个喜欢折腾技术的人。'] },
        {
          kind: 'p',
          parts: [
            '对新技术保持好奇，但不太喜欢为了新而新。相比追逐概念，我更关心一项技术究竟能解决什么问题，能不能真正落地，以及落地之后会带来什么新的问题。',
          ],
        },
        {
          kind: 'p',
          parts: [
            '喜欢古法编程，也喜欢研究新工具；喜欢买书、囤书，至于读完多少，那是另一回事。',
          ],
        },
        {
          kind: 'p',
          parts: [
            '另外，还是一位 GTA 旅游观光大使。比起完成任务，有时候我更喜欢在游戏里开着车到处闲逛，看看风景。',
          ],
        },
        {
          kind: 'p',
          parts: [
            '我不太确定这里最终会变成什么样子。可能会越来越像一本技术笔记，也可能会逐渐演变成一个装着各种奇怪想法的个人档案。',
          ],
        },
        { kind: 'p', parts: ['没关系，慢慢来。'] },
        { kind: 'h2', text: '从哪里开始？' },
        {
          kind: 'p',
          parts: [
            '如果你是来找知识和文章的，可以从',
            { to: '/blog', label: '手记' },
            '开始。',
          ],
        },
        {
          kind: 'p',
          parts: [
            '如果你想看看我做过哪些项目、工具和有意思的尝试，可以去',
            { to: '/projects', label: '造物' },
            '逛逛。',
          ],
        },
        {
          kind: 'p',
          parts: [
            '如果你还没想好看什么，不妨从',
            { to: '/graph', label: '知识图谱' },
            '开始，随便点开一个感兴趣的主题。',
          ],
        },
        { kind: 'p', parts: ['希望这里能有一些东西，恰好对你有用。'] },
      ],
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
    nav: { blog: 'Writing', projects: 'Making', graph: 'Graph', about: 'About', source: 'Code' },
    toc: 'Contents',
    role: 'Old-school programming enthusiast · AI explorer · GTA sightseeing ambassador',
    location: 'Tokyo',
    intro: [
      'This is my personal site, and a knowledge base I maintain for the long term. Everything I publish on my WeChat account is mirrored here with its images — old posts are hard to find there, and some ideas are worth revisiting, refining, and keeping.',
      'Five sections: AI basics (400-plus reorganized daily notes), tech notes that take concrete problems apart, architecture methods, notes on teams and management, and musings for everything else. A knowledge graph links posts, topics, and tags. Lately most of my attention is on AI, especially where it meets real work.',
      'The author likes tinkering, and hoarding books — how many get finished is another matter. Not sure what this place will become. That is fine — slowly does it.',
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
    about: {
      kicker: 'about',
      title: 'About this place',
      description: 'About this site: what it is, what you will find here, the author, and where to start.',
      blocks: [
        { kind: 'p', parts: ['This is my personal site, and a knowledge repository maintained over the long term.'] },
        {
          kind: 'p',
          parts: [
            'I normally write articles on my WeChat official account, covering technology, architecture, product, management, and all kinds of thoughts that are not so easy to categorize. When something I have written only stays on the account, I always feel it is a bit of a shame. On the one hand, old articles are hard to find; on the other hand, much knowledge and thinking is worth revisiting, supplementing, and letting settle.',
          ],
        },
        { kind: 'p', parts: ['So this site came to be.'] },
        {
          kind: 'p',
          parts: [
            'Here I mirror articles published on the account, preserving the original text, images, and the full reading experience as far as possible. I also put some things here that do not suit being written as WeChat articles. It is not just a backup site for articles; it is more like a personal knowledge base that keeps growing. I hope that when I look back years from now, I can still find the way I thought about problems back then, and also see just how far I have really come.',
          ],
        },
        { kind: 'h2', text: "What's here?" },
        { kind: 'p', parts: ['For now, the content mainly falls into a few directions:'] },
        {
          kind: 'list',
          items: [
            {
              lead: 'Tech notes',
              parts: [
                ': records of technical practice and breakdowns of specific problems. There are both fundamentals and some lessons learned from pitfalls. Rather than listing concepts, I prefer to get to the bottom of how a problem came about.',
              ],
            },
            {
              lead: 'Architecture',
              parts: [
                ': on system design, software architecture, technology selection, and how complex systems are broken down, organized, and made to collaborate. The focus is not only the technology itself, but also the trade-offs behind it.',
              ],
            },
            {
              lead: 'Management',
              parts: [
                ': some observations and practices around teams, organizations, products, and management. Technology is ultimately created, used, and maintained by people, so some questions inevitably come back to people.',
              ],
            },
            {
              lead: 'Musings',
              parts: [
                ': a place that does not care much about categories. It might be a thought that pops up suddenly, or an observation or question about something, or simply wanting to write down what is in my head.',
              ],
            },
          ],
        },
        { kind: 'p', parts: ['Besides that, there is also a knowledge graph that is continuously updated.'] },
        {
          kind: 'p',
          parts: [
            'It links articles, topics, and tags. You can start from an article and keep exploring along related concepts, or start from a topic and go the other way to find all related content. Compared with a simple table of contents, I hope it can show the connections between different pieces of knowledge, as well as the threads that my thinking has gradually formed over these years.',
          ],
        },
        {
          kind: 'p',
          parts: [
            'Recently, my attention has been more on AI. Especially AI applications in real business scenarios, engineering practice, automation, and the changes it may bring to software development and how companies operate. This area is still being explored and accumulated.',
          ],
        },
        { kind: 'h2', text: 'About the author' },
        { kind: 'p', parts: ['Someone who likes to tinker with technology.'] },
        {
          kind: 'p',
          parts: [
            'Curious about new technology, but not too fond of being new for the sake of being new. Rather than chasing concepts, I care more about what problem a technology can actually solve, whether it can truly be put into practice, and what new problems it brings after it lands.',
          ],
        },
        {
          kind: 'p',
          parts: [
            'I like old-school programming, and I also like studying new tools; I like buying books and hoarding books — as for how many I have actually read, that is another matter.',
          ],
        },
        {
          kind: 'p',
          parts: [
            'Also, I am a GTA sightseeing ambassador. Rather than completing missions, sometimes I prefer to drive around in the game and look at the scenery.',
          ],
        },
        {
          kind: 'p',
          parts: [
            'I am not quite sure what this place will eventually become. It may look more and more like a technical notebook, or it may gradually evolve into a personal archive holding all sorts of strange ideas.',
          ],
        },
        { kind: 'p', parts: ['It is fine. Take it slow.'] },
        { kind: 'h2', text: 'Where to start?' },
        {
          kind: 'p',
          parts: [
            'If you are here for knowledge and articles, you can start with ',
            { to: '/blog', label: 'Writing' },
            '.',
          ],
        },
        {
          kind: 'p',
          parts: [
            'If you want to see what projects, tools, and interesting experiments I have made, you can wander over to ',
            { to: '/projects', label: 'Making' },
            '.',
          ],
        },
        {
          kind: 'p',
          parts: [
            'If you have not decided what to read yet, you might as well start with the ',
            { to: '/graph', label: 'Knowledge graph' },
            ' and click on any topic that interests you.',
          ],
        },
        { kind: 'p', parts: ['I hope there will be something here that happens to be useful to you.'] },
      ],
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
