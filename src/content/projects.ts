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
  /** 占位示例数据会显示「示例」角标，替换成真实项目后删掉这行 */
  placeholder?: boolean;
};

/**
 * 新增项目：复制一段，改 slug / name / repo / tagline / description，
 * 把截图放进 public/media/projects/，然后按顺序放进 projects 数组即可。
 * tagline / description / tags 两种语言都要写 —— 页面按当前语言取。
 */
export const projects: Project[] = [
  {
    slug: 'atlas',
    name: 'atlas',
    repo: 'iopanda/atlas',
    tagline: {
      zh: '把服务之间的调用关系画成一张可以查的地图',
      en: 'A searchable map of how your services call each other',
    },
    description: {
      zh: '示例：从网关与链路追踪数据里还原服务依赖，生成可检索的依赖图，用来回答「改这里会影响谁」。支持按环境、按版本对比，找出只在一个集群里存在的隐式依赖。',
      en: 'Sample: rebuild service dependencies from gateway logs and traces into a searchable graph, so "what breaks if I change this" has an answer. Compare by environment or version to surface implicit dependencies that exist in exactly one cluster.',
    },
    tags: {
      zh: ['Go', '可观测性', '图数据库'],
      en: ['Go', 'Observability', 'Graph DB'],
    },
    cover: '/media/projects/atlas.svg',
    coverAlt: {
      zh: 'atlas 的依赖图界面示意图',
      en: 'Sketch of the atlas dependency graph view',
    },
    year: '2026',
    placeholder: true,
  },
  {
    slug: 'kettle',
    name: 'kettle',
    repo: 'iopanda/kettle',
    tagline: {
      zh: '让跨库同步变成一份可读的声明式配置',
      en: 'Cross-database sync as one readable declarative file',
    },
    description: {
      zh: '示例：把 MySQL 到 ClickHouse 的同步写成一份 YAML，声明表、字段映射与增量游标，由它负责生成任务、重试与对账。目标是让数据同步的变更也能走代码评审。',
      en: 'Sample: describe MySQL-to-ClickHouse sync in a single YAML — tables, column mapping, incremental cursor — and let it generate jobs, retries, and reconciliation. The goal is letting sync changes go through code review like everything else.',
    },
    tags: {
      zh: ['TypeScript', '数据工程', 'CLI'],
      en: ['TypeScript', 'Data engineering', 'CLI'],
    },
    cover: '/media/projects/kettle.svg',
    coverAlt: {
      zh: 'kettle 的同步任务配置界面示意图',
      en: 'Sketch of a kettle sync job configuration',
    },
    year: '2026',
    placeholder: true,
  },
  {
    slug: 'tangram',
    name: 'tangram',
    repo: 'iopanda/tangram',
    tagline: {
      zh: '用几块小积木拼出内部工具的界面',
      en: 'Internal tools assembled from a few small pieces',
    },
    description: {
      zh: '示例：一套面向内部系统的 React 组件与约定，表格、筛选器、批量操作都按同一套交互实现。解决的问题是内部工具各写各的，半年后没人认得出哪个按钮是危险的。',
      en: 'Sample: a set of React components and conventions for internal systems — tables, filters, bulk actions all behaving the same way. It solves internal tools growing apart until nobody can tell which button is the dangerous one.',
    },
    tags: {
      zh: ['React', 'TypeScript', '设计系统'],
      en: ['React', 'TypeScript', 'Design system'],
    },
    cover: '/media/projects/tangram.svg',
    coverAlt: {
      zh: 'tangram 的组件预览界面示意图',
      en: 'Sketch of the tangram component gallery',
    },
    year: '2026',
    placeholder: true,
  },
];

export const projectBySlug = new Map(projects.map((project) => [project.slug, project]));
