import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { postsFor } from '../content/posts';
import { projects } from '../content/projects';
import { categories, site } from '../site.config';
import { localize, useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';
import { useTheme } from '../theme';
import MatrixOverlay from '../components/MatrixOverlay';
import KnowledgeGraph from '../components/KnowledgeGraph';
import { buildGraph } from '../lib/graph';
import { PostRow } from '../components/Row';

const more = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M4.5 19.5 19.5 4.5m0 0H8.25m11.25 0v11.25" />
  </svg>
);

export default function Home() {
  const locale = useLocale();
  const t = useStrings();
  usePageMeta(t.role, t.intro[0]);

  const { theme } = useTheme();
  const latest = postsFor(locale).slice(0, 5);
  const works = projects.slice(0, 3);

  // 首页只放一张缩小的全站图谱，点击进 /graph
  const graph = useMemo(
    () => buildGraph(postsFor(locale), categories, t.categories, localize('/blog', locale)),
    [locale, t],
  );

  const [egg, setEgg] = useState(false);
  const rolled = useRef(false);

  // 彩蛋只在暗色模式下抽签，10% 命中；?neo=1 / ?neo=0 可手动开关（调试用）
  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get('neo');
    if (forced === '1' || forced === '0') {
      setEgg(forced === '1' && theme === 'dark');
      return;
    }
    if (rolled.current) return;
    rolled.current = true;
    if (theme === 'dark' && Math.random() < 0.1) setEgg(true);
  }, [theme]);

  // 切到亮色就收起，免得亮底上突然一块黑屏
  useEffect(() => {
    if (theme !== 'dark') setEgg(false);
  }, [theme]);

  const dismissEgg = useCallback(() => setEgg(false), []);

  return (
    <>
      {egg ? <MatrixOverlay onDismiss={dismissEgg} /> : null}

      <div className="frame home-frame">
        <div className="col">
          <header className="home-head">
            <h1 className="display">
              <span className="mark-io">{site.name.slice(0, 2)}</span>
              {site.name.slice(2)}
              <span className="stop">.</span>
            </h1>
            <div className="home-meta">
              <span>{t.role.replaceAll('，', ' · ')}</span>
              <span>{t.location} · GMT+9</span>
            </div>
          </header>

          <div className="home-intro">
            <p>{t.intro[0]}</p>
            <p>
              {t.intro[1]}
              {locale === 'en' ? ' ' : ''}
              {t.introTail.lead}
              <Link className="link-prose" to={localize('/blog', locale)}>
                {t.nav.blog}
              </Link>
              {t.introTail.mid}
              <Link className="link-prose" to={localize('/projects', locale)}>
                {t.nav.projects}
              </Link>
              {t.introTail.tail}
            </p>
          </div>


          <section className="section" aria-labelledby="latest">
            <div className="section-head">
              <h2 className="section-label" id="latest">
                {t.latest}
              </h2>
              <Link className="section-more" to={localize('/blog', locale)}>
                {t.viewAll} {more}
              </Link>
            </div>
            <ul className="rows">
              {latest.map((post) => (
                <PostRow key={post.slug} post={post} />
              ))}
            </ul>
          </section>

          <section className="section" aria-labelledby="works">
            <div className="section-head">
              <h2 className="section-label" id="works">
                {t.works}
              </h2>
              <Link className="section-more" to={localize('/projects', locale)}>
                {t.viewAll} {more}
              </Link>
            </div>
            <ul className="rows">
              {works.map((project) => (
                <li key={project.slug}>
                  <Link className="row" to={localize('/projects', locale)}>
                    <svg
                      className="row-arrow"
                      viewBox="0 0 12 12"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      aria-hidden="true"
                    >
                      <path d="M1.5 6h9M6.6 2.4 10.2 6l-3.6 3.6" />
                    </svg>
                    <span className="row-title">{project.tagline[locale]}</span>
                    <span className="row-meta">{project.year ?? '—'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="home-side">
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
        </aside>
      </div>
    </>
  );
}
