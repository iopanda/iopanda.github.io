import { Link } from 'react-router-dom';
import { postsUnder } from '../content/posts';
import { childSections, sectionBlurb, sectionFor, sectionName } from '../content/sections';
import { localize, useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';
import { NumberedRow } from '../components/Row';
import SiteAside from '../components/SiteAside';

/** 栏目页：/blog/ai-basics/<section...>，列出子栏目与本栏目下的文章。 */
export default function SectionPage({ sectionPath }: { sectionPath: string[] }) {
  const locale = useLocale();
  const t = useStrings();
  const section = sectionFor(sectionPath)!;

  const name = sectionName(section, locale);
  const blurb = sectionBlurb(section, locale);
  const children = childSections(section);
  const articles = postsUnder(locale, sectionPath);
  const base = localize('/blog', locale);

  usePageMeta(name, blurb);

  return (
    <div className="frame home-frame">
      <div className="col">
        <header className="page-head">
          <p className="kicker">{section.number}</p>
          <h1 className="page-title">{name}</h1>
          {blurb ? <p className="page-lede">{blurb}</p> : null}
          <p className="section-stat">
            {t.section.articles(section.count)}
            {children.length > 0 ? ` · ${t.section.subsections(children.length)}` : ''}
          </p>
        </header>

        {children.length > 0 ? (
          <ul className="subsections">
            {children.map((child) => (
              <li key={child.path}>
                <Link className="subsection" to={`${base}/ai-basics/${child.path}`}>
                  <span className="subsection-number">{child.number}</span>
                  <span className="subsection-body">
                    <span className="subsection-name">{sectionName(child, locale)}</span>
                    {sectionBlurb(child, locale) ? (
                      <span className="subsection-blurb">{sectionBlurb(child, locale)}</span>
                    ) : null}
                  </span>
                  <span className="subsection-count">{String(child.count).padStart(2, '0')}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        {articles.length > 0 ? (
          <ul className="rows section-articles">
            {articles.map((post) => (
              <NumberedRow key={post.id} post={post} />
            ))}
          </ul>
        ) : null}

        {children.length === 0 && articles.length === 0 ? (
          <p className="empty">{t.blog.empty}</p>
        ) : null}

        <p className="section-back">
          <Link className="link-prose" to={base}>
            {t.post.back}
          </Link>
        </p>
      </div>

      <aside className="home-side">
        <SiteAside />
      </aside>
    </div>
  );
}
