import manifest from './sections.json';
import type { Locale } from '../i18n';

export type Section = {
  /** 相对 ai-basics 的路径，例如 models/foundations */
  path: string;
  /** 上级栏目路径；一级栏目为 ai-basics */
  parent: string;
  /** 新编号，例如 01.01 */
  number: string;
  order: number;
  /** 子栏目路径 */
  children: string[];
  /** 本栏目直属文章数 */
  articles: number;
  /** 本栏目及所有子栏目的文章数 */
  count: number;
  zh_name: string;
  en_name: string;
  zh_blurb: string;
  en_blurb: string;
};

const nodes = (manifest as { nodes: Section[] }).nodes;

const byPath = new Map(nodes.map((node) => [node.path, node]));

export function sectionFor(path: string | string[]): Section | undefined {
  return byPath.get(Array.isArray(path) ? path.join('/') : path);
}

export function sectionName(section: Section, locale: Locale): string {
  return locale === 'zh' ? section.zh_name || section.en_name : section.en_name || section.zh_name;
}

export function sectionBlurb(section: Section, locale: Locale): string {
  return locale === 'zh' ? section.zh_blurb || section.en_blurb : section.en_blurb || section.zh_blurb;
}

/** 一级栏目（AI 基础下面的六组） */
export const rootSections: Section[] = nodes
  .filter((node) => node.parent === 'ai-basics')
  .sort((a, b) => a.order - b.order);

export function childSections(section: Section | undefined): Section[] {
  if (!section) return rootSections;
  return section.children
    .map((path) => byPath.get(path))
    .filter((node): node is Section => Boolean(node))
    .sort((a, b) => a.order - b.order);
}

/** 面包屑用：从一级栏目到目标栏目的链路 */
export function sectionChain(path: string[]): Section[] {
  const chain: Section[] = [];
  for (let index = 1; index <= path.length; index += 1) {
    const node = byPath.get(path.slice(0, index).join('/'));
    if (node) chain.push(node);
  }
  return chain;
}
