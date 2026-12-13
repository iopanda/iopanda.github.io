import { projects } from '../content/projects';
import { usePageMeta } from '../lib/meta';

export default function Projects() {
  usePageMeta('造物', '自己写的开源项目：每个解决一个具体问题，附仓库与截图。');
  return (
    <div className="wrap">
      <header className="page-head">
        <p className="eyebrow">造物</p>
        <h1 className="page-title">开源项目</h1>
        <p className="page-lede">
          每个项目都是为某个具体麻烦写的。下面说明它解决什么问题、怎么用、以及为什么这样做。
        </p>
      </header>

      <div className="project-grid">
        {projects.map((project) => (
          <article key={project.slug} className="project-card" id={project.slug}>
            <a
              className="project-cover"
              href={`https://github.com/${project.repo}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`${project.name} 的 GitHub 仓库`}
            >
              <img src={project.cover} alt={project.coverAlt} loading="lazy" />
            </a>

            <div className="project-body">
              <div className="project-title-row">
                <h2 className="project-name">{project.name}</h2>
                {project.placeholder ? <span className="badge">示例</span> : null}
                {project.year ? <span className="project-year">{project.year}</span> : null}
              </div>

              <p className="project-tagline">{project.tagline}</p>
              <p className="project-desc">{project.description}</p>

              <ul className="tag-row">
                {project.tags.map((tag) => (
                  <li key={tag} className="chip">
                    {tag}
                  </li>
                ))}
              </ul>

              <div className="project-links">
                <a href={`https://github.com/${project.repo}`} target="_blank" rel="noreferrer">
                  GitHub
                  <span className="external" aria-hidden="true">
                    ↗
                  </span>
                </a>
                {project.url ? (
                  <a href={project.url} target="_blank" rel="noreferrer">
                    站点
                    <span className="external" aria-hidden="true">
                      ↗
                    </span>
                  </a>
                ) : null}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
