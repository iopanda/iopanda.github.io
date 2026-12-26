import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { postsFor } from '../content/posts';
import { localize, useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';
import KnowledgeGraph from '../components/KnowledgeGraph';
import { buildGraph } from '../lib/graph';

/** 手记与标签连成一张图：结构来自 frontmatter，不额外维护数据。 */
export default function Graph() {
  const locale = useLocale();
  const t = useStrings();
  const notes = postsFor(locale);
  const base = localize('/blog', locale);

  const { nodes, links, tagCount } = useMemo(
    () => buildGraph(notes, base),
    [notes, base],
  );

  usePageMeta(t.graph.title, t.graph.lede(notes.length, tagCount));

  return (
    <div className="graph-page">
      <header className="frame graph-page-head">
        <div className="col">
          <p className="kicker">{t.graph.kicker}</p>
          <h1 className="page-title">{t.graph.title}</h1>
          <p className="page-lede">{t.graph.lede(notes.length, tagCount)}</p>
        </div>
        <div className="graph-page-side">
          <p className="graph-hint">{t.graph.hint}</p>
          <ul className="graph-legend" aria-hidden="true">
            <li>
              <span className="legend-dot is-post" />
              {t.graph.legend.post}
            </li>
            <li>
              <span className="legend-dot is-tag" />
              {t.graph.legend.tag}
            </li>
          </ul>
        </div>
      </header>

      <div className="graph-fill">
        <div className="frame graph-frame">
          <div className="col graph-col">
            <KnowledgeGraph
              nodes={nodes}
              links={links}
              resetLabel={t.graph.reset}
              ariaLabel={t.graph.aria}
              kindLabels={t.graph.legend}
              allowFullscreen
              fullscreenLabel={t.graph.fullscreen}
              exitFullscreenLabel={t.graph.exitFullscreen}
            />
          </div>
        </div>
      </div>

      <ul className="sr-only">
        {notes.map((note) => (
          <li key={note.id}>
            <Link to={`${base}/${note.id}`}>{note.title}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}