import { Link, useSearchParams } from 'react-router-dom';
import { categories } from '../site.config';
import { postsFor } from '../content/posts';
import { rootSections, sectionBlurb, sectionName } from '../content/sections';
import { localize, useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';
import { PostRow } from '../components/Row';
import SiteAside from '../components/SiteAside';

const KNOWN_CATEGORIES = new Set<string>(categories);

export default function Blog() {
  const locale = useLocale();
  const t = useStrings();
  const all = postsFor(locale);
  usePageMeta(t.blog.title, t.blog.lede(all.length));

  const [params] = useSearchParams();
  const requested = params.get('c');
  const active = requested && KNOWN_CATEGORIES.has(requested) ? requested : 'all';

  const groups = categories.map((slug) => ({
    slug,
    name: t.categories[slug].name,
    list: all.filter((post) => post.category === slug),
  }));

  const filtered = active === 'all' ? all : (groups.find((group) => group.slug === active)?.list ?? []);
  const base = localize('/blog', locale);

  // AI 基础已经是课程式的栏目树，不再按平铺的文章列表展示
  const sectionList = (
    <ul className="subsections">
      {rootSections.map((section) => (
        <li key={section.path}>
          <Link className="subsection" to={`${base}/ai-basics/${section.path}`}>
            <span className="subsection-number">{section.number}</span>
            <span className="subsection-body">
              <span className="subsection-name">{sectionName(section, locale)}</span>
              {sectionBlurb(section, locale) ? (
                <span className="subsection-blurb">{sectionBlurb(section, locale)}</span>
              ) : null}
            </span>
            <span className="subsection-count">{String(section.count).padStart(2, '0')}</span>
          </Link>
        </li>
      ))}
    </ul>
  );

  const hasSections = active === 'ai-basics' || active === 'all';

  // AI 基础有 400+ 篇，列表页只给最近十篇做入口，其余走栏目树
  const aiList = groups.find((group) => group.slug === 'ai-basics')?.list ?? [];
  const aiPreview = aiList.slice(0, 10);
  const aiRows = (
    <>
      <div className="cat-head">
        <h2 className="cat-name">{t.blog.latest}</h2>
        <span className="cat-count">{String(aiList.length).padStart(2, '0')}</span>
      </div>
      <ul className="cat-rows">
        {aiPreview.map((post) => (
          <PostRow key={post.id} post={post} />
        ))}
      </ul>
    </>
  );

  return (
    <div className="frame home-frame">
      <div className="col">
        <header className="page-head">
          <p className="kicker">{t.blog.kicker}</p>
          <h1 className="page-title">{t.blog.title}</h1>
          <p className="page-lede">{t.blog.lede(all.length)}</p>
        </header>

        <nav className="filters" aria-label={t.blog.filtersAria}>
          <Link className={active === 'all' ? 'filter is-active' : 'filter'} to={base}>
            {t.blog.all} <span>{all.length}</span>
          </Link>
          {groups.map((group) => (
            <Link
              key={group.slug}
              className={active === group.slug ? 'filter is-active' : 'filter'}
              to={`${base}?c=${group.slug}`}
            >
              {group.name} <span>{group.list.length}</span>
            </Link>
          ))}
        </nav>

        {active === 'all' ? (
          groups
            .filter((group) => group.list.length > 0)
            .map((group) => (
              <section key={group.slug} className="cat-block" aria-labelledby={`cat-${group.slug}`}>
                <div className="cat-head">
                  <h2 className="cat-name" id={`cat-${group.slug}`}>
                    {group.name}
                  </h2>
                  <span className="cat-count">{String(group.list.length).padStart(2, '0')}</span>
                </div>
                {group.slug === 'ai-basics' ? (
                  <>
                    {sectionList}
                    {aiRows}
                  </>
                ) : (
                  <ul className="cat-rows">
                    {group.list.map((post) => (
                      <PostRow key={post.id} post={post} />
                    ))}
                  </ul>
                )}
              </section>
            ))
        ) : (
          <>
            {active === 'ai-basics' ? (
              <>
                {sectionList}
                {aiRows}
              </>
            ) : (
              <ul className="cat-rows">
                {filtered.map((post) => (
                  <PostRow key={post.id} post={post} />
                ))}
              </ul>
            )}
          </>
        )}

        {filtered.length === 0 && !hasSections ? <p className="empty">{t.blog.empty}</p> : null}
      </div>

      <aside className="home-side">
        <SiteAside />
      </aside>
    </div>
  );
}
