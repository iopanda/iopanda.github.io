import { Link } from 'react-router-dom';
import { posts, formatDate } from '../content/posts';
import { projects } from '../content/projects';
import { categories, site } from '../site.config';
import { usePageMeta } from '../lib/meta';

type Entry =
  | { kind: 'internal'; to: string; label: string; desc: string; meta: string }
  | { kind: 'external'; href: string; label: string; desc: string; meta: string };

const entries: Entry[] = [
  {
    kind: 'internal',
    to: '/blog',
    label: '手记',
    desc: '读过的、写过的、想明白的',
    meta: `${posts.length} 篇`,
  },
  {
    kind: 'internal',
    to: '/projects',
    label: '造物',
    desc: '自己动手做出来的东西',
    meta: `${projects.length} 个项目`,
  },
  {
    kind: 'external',
    href: site.links.github,
    label: '源码',
    desc: '不是列表，是代码本身',
    meta: 'GitHub',
  },
];

export default function Home() {
  usePageMeta(site.role, site.intro[0]);
  const recent = posts.slice(0, 3);
  const featured = projects.slice(0, 2);

  return (
    <div className="wrap">
      <section className="hero">
        <p className="eyebrow">
          {site.location} · 个人站点
        </p>
        <h1 className="hero-name">{site.name}</h1>
        <p className="hero-role">{site.role}</p>
        <div className="hero-intro">
          {site.intro.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      <nav className="entries" aria-label="站点入口">
        {entries.map((entry) => {
          const inner = (
            <>
              <span className="entry-label">{entry.label}</span>
              <span className="entry-desc">{entry.desc}</span>
              <span className="entry-meta">
                {entry.meta}
                <span className="arrow" aria-hidden="true">
                  →
                </span>
              </span>
            </>
          );
          return entry.kind === 'internal' ? (
            <Link key={entry.label} className="entry" to={entry.to}>
              {inner}
            </Link>
          ) : (
            <a
              key={entry.label}
              className="entry"
              href={entry.href}
              target="_blank"
              rel="noreferrer"
            >
              {inner}
            </a>
          );
        })}
      </nav>

      <section className="section">
        <header className="section-head">
          <h2>最近写过</h2>
          <Link className="section-more" to="/blog">
            全部
          </Link>
        </header>
        <ul className="post-list">
          {recent.map((post) => {
            const category = categories.find((c) => c.slug === post.category);
            return (
              <li key={post.slug} className="post-row">
                <Link to={`/blog/${post.slug}`} className="post-link grid-inline">
                  <span className="post-cat">{category?.name}</span>
                  <span className="post-title">{post.title}</span>
                  <span className="post-date">{formatDate(post.date)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="section">
        <header className="section-head">
          <h2>在做的</h2>
          <Link className="section-more" to="/projects">
            全部
          </Link>
        </header>
        <ul className="project-strip">
          {featured.map((project) => (
            <li key={project.slug}>
              <Link to="/projects" className="strip-card">
                <span className="strip-name">{project.name}</span>
                <span className="strip-tagline">{project.tagline}</span>
                <span className="strip-tags">{project.tags.join(' · ')}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
