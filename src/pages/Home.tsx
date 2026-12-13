import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { posts } from '../content/posts';
import { projects } from '../content/projects';
import { site } from '../site.config';
import { usePageMeta } from '../lib/meta';
import { useTheme } from '../theme';
import MatrixOverlay from '../components/MatrixOverlay';
import { PostRow } from '../components/Row';

const more = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M4.5 19.5 19.5 4.5m0 0H8.25m11.25 0v11.25" />
  </svg>
);

export default function Home() {
  usePageMeta(site.role, site.intro[0]);
  const { theme } = useTheme();
  const latest = posts.slice(0, 5);
  const works = projects.slice(0, 3);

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

      <div className="frame">
        <div className="col">
          <header className="home-head">
            <h1 className="display">
              {site.name}
              <span className="stop">.</span>
            </h1>
            <div className="home-meta">
              <span>{site.role.replaceAll('，', ' · ')}</span>
              <span>{site.location} · GMT+9</span>
            </div>
          </header>

          <div className="home-intro">
            <p>{site.intro[0]}</p>
            <p>
              {site.intro[1]} 更系统的记录收在
              <Link className="link-prose" to="/blog">
                手记
              </Link>
              ，动手做的东西放在
              <Link className="link-prose" to="/projects">
                造物
              </Link>
              。
            </p>
          </div>

          <ul className="home-links">
            <li>
              <Link to="/blog">手记</Link>
            </li>
            <li className="sep" aria-hidden="true">
              ·
            </li>
            <li>
              <Link to="/projects">造物</Link>
            </li>
            <li className="sep" aria-hidden="true">
              ·
            </li>
            <li>
              <a href={site.links.github} target="_blank" rel="noreferrer">
                源码
              </a>
            </li>
            <li className="sep" aria-hidden="true">
              ·
            </li>
            <li>
              <a href="/blog?c=ai-basics">AI 基础</a>
            </li>
          </ul>

          <section className="section" aria-labelledby="latest">
            <div className="section-head">
              <h2 className="section-label" id="latest">
                最新手记
              </h2>
              <Link className="section-more" to="/blog">
                全部 {more}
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
                造物
              </h2>
              <Link className="section-more" to="/projects">
                全部 {more}
              </Link>
            </div>
            <ul className="rows">
              {works.map((project) => (
                <li key={project.slug}>
                  <Link className="row" to="/projects">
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
                    <span className="row-title">{project.tagline}</span>
                    <span className="row-meta">{project.year ?? '—'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
