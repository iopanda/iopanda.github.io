import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { categories, site } from '../site.config';
import { postsFor } from '../content/posts';
import { localize, useLocale, useStrings } from '../i18n';
import KnowledgeGraph from './KnowledgeGraph';
import { buildGraph } from '../lib/graph';

const more = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M4.5 19.5 19.5 4.5m0 0H8.25m11.25 0v11.25" />
  </svg>
);

/** 右侧栏：全站图谱预览 + 站点菜单，首页与手记索引页共用 */
export default function SiteAside() {
  const locale = useLocale();
  const t = useStrings();

  const graph = useMemo(
    () => buildGraph(postsFor(locale), categories, t.categories, localize('/blog', locale)),
    [locale, t],
  );

  return (
    <>
      <section className="section graph-teaser" aria-labelledby="graph-teaser">
        <div className="section-head">
          <h2 className="section-label" id="graph-teaser">
            {t.graph.teaser}
          </h2>
          <Link className="section-more" to={localize('/graph', locale)}>
            {t.graph.open} {more}
          </Link>
        </div>
        <p className="section-lede">{t.graph.teaserLede}</p>
        <Link className="graph-teaser-link" to={localize('/graph', locale)} aria-label={t.graph.open}>
          <KnowledgeGraph
            nodes={graph.nodes}
            links={graph.links}
            resetLabel={t.graph.reset}
            ariaLabel={t.graph.aria}
            kindLabels={t.graph.legend}
            variant="mini"
          />
        </Link>
      </section>

      <nav className="home-side-nav" aria-labelledby="site-map">
        <h2 className="section-label" id="site-map">
          {t.siteMap}
        </h2>
        <ul className="home-linklist">
          <li>
            <Link to={localize('/blog', locale)}>{t.homeLinks.writing}</Link>
          </li>
          <li>
            <Link to={localize('/projects', locale)}>{t.homeLinks.making}</Link>
          </li>
          <li>
            <a href={site.links.github} target="_blank" rel="noreferrer">
              {t.homeLinks.code}
            </a>
          </li>
          {site.links.linkedin ? (
            <li>
              <a href={site.links.linkedin} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
            </li>
          ) : null}
          <li>
            <Link to={`${localize('/blog', locale)}?c=ai-basics`}>{t.homeLinks.ai}</Link>
          </li>
        </ul>
      </nav>
    </>
  );
}
