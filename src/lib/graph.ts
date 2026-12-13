import type { Post } from '../content/posts';
import type { CategorySlug } from '../site.config';
import type { GraphLink, GraphNode } from '../components/KnowledgeGraph';

type CategoryNames = Record<CategorySlug, { name: string }>;

/** 标签、分类被多少篇手记用到：用来给连线配权重，也让中心节点亮得更重 */
function weighLinks(nodes: GraphNode[], links: GraphLink[], coreId?: string): { nodes: GraphNode[]; links: GraphLink[] } {
  const degree = new Map<string, number>();
  for (const link of links) {
    degree.set(link.source, (degree.get(link.source) ?? 0) + 1);
    degree.set(link.target, (degree.get(link.target) ?? 0) + 1);
  }
  return {
    nodes: nodes.map((node) => ({ ...node, degree: degree.get(node.id) ?? 0, core: node.id === coreId })),
    links: links.map((link) => ({
      ...link,
      // 连到中心节点的线最粗，其余按两端节点的连接数递增
      weight:
        link.source === coreId || link.target === coreId
          ? 2.4
          : 1 + Math.min(1.6, ((degree.get(link.source) ?? 1) + (degree.get(link.target) ?? 1) - 2) * 0.18),
    })),
  };
}

/** 全站图谱：手记、分类、标签连成一张图，结构完全来自 frontmatter */
export function buildGraph(
  notes: Post[],
  categories: readonly CategorySlug[],
  names: CategoryNames,
  base: string,
): { nodes: GraphNode[]; links: GraphLink[]; tagCount: number } {
  const nodes: GraphNode[] = categories.map((slug) => ({
    id: `cat:${slug}`,
    kind: 'category',
    label: names[slug].name,
    href: `${base}?c=${slug}`,
    weight: 0,
    degree: 0,
  }));

  const links: GraphLink[] = [];
  const tagIds = new Map<string, string>();

  for (const note of notes) {
    const id = `post:${note.slug}`;
    nodes.push({
      id,
      kind: 'post',
      label: note.title,
      href: `${base}/${note.slug}`,
      weight: note.readingMinutes,
      degree: 0,
    });
    links.push({ source: id, target: `cat:${note.category}` });

    for (const tag of note.tags) {
      const key = tag.toLowerCase();
      let tagId = tagIds.get(key);
      if (!tagId) {
        tagId = `tag:${key}`;
        tagIds.set(key, tagId);
        nodes.push({ id: tagId, kind: 'tag', label: tag, weight: 0, degree: 0 });
      }
      links.push({ source: id, target: tagId });
    }
  }

  return { ...weighLinks(nodes, links), tagCount: tagIds.size };
}

/**
 * 本地图谱：只留当前这篇、它的分类与标签，再加上与它共享标签的手记。
 * 相当于 Obsidian 的 Local Graph，点任意节点都能跳过去。
 */
export function buildLocalGraph(
  note: Post,
  notes: Post[],
  names: CategoryNames,
  base: string,
): { nodes: GraphNode[]; links: GraphLink[]; neighbours: number } {
  const coreId = `post:${note.slug}`;
  const nodes: GraphNode[] = [
    { id: coreId, kind: 'post', label: note.title, href: `${base}/${note.slug}`, weight: note.readingMinutes, degree: 0 },
    {
      id: `cat:${note.category}`,
      kind: 'category',
      label: names[note.category].name,
      href: `${base}?c=${note.category}`,
      weight: 0,
      degree: 0,
    },
  ];
  const links: GraphLink[] = [{ source: coreId, target: `cat:${note.category}` }];

  const coreTags = new Set(note.tags.map((tag) => tag.toLowerCase()));
  const tagIds = new Map<string, string>();
  for (const tag of note.tags) {
    const key = tag.toLowerCase();
    const id = `tag:${key}`;
    tagIds.set(key, id);
    nodes.push({ id, kind: 'tag', label: tag, weight: 0, degree: 0 });
    links.push({ source: coreId, target: id });
  }

  let neighbours = 0;
  for (const other of notes) {
    if (other.slug === note.slug) continue;
    const shared = other.tags.filter((tag) => coreTags.has(tag.toLowerCase()));
    const sameCategory = other.category === note.category;
    if (shared.length === 0 && !sameCategory) continue;
    neighbours += 1;
    const id = `post:${other.slug}`;
    nodes.push({ id, kind: 'post', label: other.title, href: `${base}/${other.slug}`, weight: other.readingMinutes, degree: 0 });
    if (sameCategory) links.push({ source: id, target: `cat:${note.category}` });
    for (const tag of shared) {
      links.push({ source: id, target: tagIds.get(tag.toLowerCase()) ?? `tag:${tag.toLowerCase()}` });
    }
  }

  return { ...weighLinks(nodes, links, coreId), neighbours };
}
