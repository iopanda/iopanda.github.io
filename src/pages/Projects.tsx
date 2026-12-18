import { projects } from '../content/projects';
import { site } from '../site.config';
import { useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';

export default function Projects() {
  const locale = useLocale();
  const t = useStrings();
  usePageMeta(t.projects.title, t.projects.ledeBefore + site.links.github + t.projects.ledeAfter);

  return (
    <div className="frame">
      <div className="col">
        <header className="page-head">
          <p className="kicker">{t.projects.kicker}</p>
          <h1 className="page-title">{t.projects.title}</h1>
          <p className="page-lede">
            {t.projects.ledeBefore}
            <a className="link-prose" href={site.links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            {t.projects.ledeAfter}
          </p>
        </header>

        {projects.length === 0 ? (
          <p className="empty">{t.projects.empty}</p>
        ) : (
          projects.map((project) => (
            <article key={project.slug} className="project">
              <div className="project-head">
                <h2 className="project-name">{project.name}</h2>
                <div className="project-side">
                  {project.year ? <span className="project-year">{project.year}</span> : null}
                </div>
              </div>

              <p className="project-tagline">{project.tagline[locale]}</p>
              <p className="project-desc">{project.description[locale]}</p>

              <div className="project-meta">
                <a href={`https://github.com/${project.repo}`} target="_blank" rel="noreferrer">
                  {project.repo}
                </a>
                {project.url ? (
                  <a href={project.url} target="_blank" rel="noreferrer">
                    {t.projects.visit}
                  </a>
                ) : null}
                <span className="tag-list">{project.tags[locale].join(' · ')}</span>
              </div>

              <a
                className="project-cover"
                href={`https://github.com/${project.repo}`}
                target="_blank"
                rel="noreferrer"
              >
                <img src={project.cover} alt={project.coverAlt[locale]} loading="lazy" decoding="async" />
              </a>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
