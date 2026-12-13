import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { categories } from '../site.config';
import { postsFor } from '../content/posts';
import { localize, useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';
import KnowledgeGraph, { type GraphLink, type GraphNode } from '../components/KnowledgeGraph';

/** 手记、分类、标签连成一张图：结构来自 frontmatter，不额外维护数据。 */
export default function Graph() {
  const locale = useLocale();
  const t = useStrings();
  const notes = postsFor(locale);
  const base = localize('/blog', locale);

  const { nodes, links, tagCount } = useMemo(() => {
    const resultNodes: GraphNode[] = [];
    const resultLinks: GraphLink[] = [];
    const tagIds = new Map<string, string>();

    for (const slug of categories) {
      resultNodes.push({
        id: `cat:${slug}`,
        kind: 'category',
        label: t.categories[slug].name,
        href: `${base}?c=${slug}`,
        weight: 0,
      });
    }

    for (const note of notes) {
      const id = `post:${note.slug}`;
      resultNodes.push({
        id,
        kind: 'post',
        label: note.title,
        href: `${base}/${note.slug}`,
        weight: note.readingMinutes,
      });
      resultLinks.push({ source: id, target: `cat:${note.category}` });

      for (const tag of note.tags) {
        const key = tag.toLowerCase();
        let tagId = tagIds.get(key);
        if (!tagId) {
          tagId = `tag:${key}`;
          tagIds.set(key, tagId);
          resultNodes.push({ id: tagId, kind: 'tag', label: tag, weight: 0 });
        }
        resultLinks.push({ source: id, target: tagId });
      }
    }

    return { nodes: resultNodes, links: resultLinks, tagCount: tagIds.size };
  }, [notes, t, base]);

  usePageMeta(t.graph.title, t.graph.lede(notes.length, tagCount));

  return (
    <div className="frame">
      <div className="col">
        <header className="page-head">
          <p className="kicker">{t.graph.kicker}</p>
          <h1 className="page-title">{t.graph.title}</h1>
          <p className="page-lede">{t.graph.lede(notes.length, tagCount)}</p>
        </header>
      </div>

      <KnowledgeGraph
        nodes={nodes}
        links={links}
        resetLabel={t.graph.reset}
        ariaLabel={t.graph.aria}
        kindLabels={t.graph.legend}
      />

      <div className="col graph-foot">
        <p className="graph-hint">{t.graph.hint}</p>
        <ul className="graph-legend" aria-hidden="true">
          <li>
            <span className="legend-dot is-post" />
            {t.graph.legend.post}
          </li>
          <li>
            <span className="legend-dot is-category" />
            {t.graph.legend.category}
          </li>
          <li>
            <span className="legend-dot is-tag" />
            {t.graph.legend.tag}
          </li>
        </ul>

        <ul className="sr-only">
          {notes.map((note) => (
            <li key={note.slug}>
              <Link to={`${base}/${note.slug}`}>{note.title}</Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
