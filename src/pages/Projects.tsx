import { projects } from '../content/projects';
import { site } from '../site.config';
import { usePageMeta } from '../lib/meta';

export default function Projects() {
  usePageMeta('造物', '正在做和做过的东西。');

  return (
    <div className="frame">
      <div className="col">
        <header className="page-head">
          <p className="kicker">making</p>
          <h1 className="page-title">造物</h1>
          <p className="page-lede">
            一些为了自己顺手而做的东西。代码在{' '}
            <a className="link-prose" href={site.links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>{' '}
            上，欢迎拿去改。
          </p>
        </header>

        {projects.map((project) => (
          <article key={project.slug} className="project">
            <div className="project-head">
              <h2 className="project-name">{project.name}</h2>
              <div className="project-side">
                {project.placeholder ? <span className="badge">示例</span> : null}
                {project.year ? <span className="project-year">{project.year}</span> : null}
              </div>
            </div>

            <p className="project-tagline">{project.tagline}</p>
            <p className="project-desc">{project.description}</p>

            <div className="project-meta">
              <a href={`https://github.com/${project.repo}`} target="_blank" rel="noreferrer">
                {project.repo}
              </a>
              {project.url ? (
                <a href={project.url} target="_blank" rel="noreferrer">
                  查看
                </a>
              ) : null}
              <span className="tag-list">{project.tags.join(' · ')}</span>
            </div>

            <a className="project-cover" href={`https://github.com/${project.repo}`} target="_blank" rel="noreferrer">
              <img src={project.cover} alt={project.coverAlt} loading="lazy" decoding="async" />
            </a>
          </article>
        ))}
      </div>
    </div>
  );
}
