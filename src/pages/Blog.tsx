import { Link, useSearchParams } from 'react-router-dom';
import { categories } from '../site.config';
import { postsFor } from '../content/posts';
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
                <ul className="cat-rows">
                  {group.list.map((post) => (
                    <PostRow key={post.slug} post={post} />
                  ))}
                </ul>
              </section>
            ))
        ) : (
          <ul className="cat-rows">
            {filtered.map((post) => (
              <PostRow key={post.slug} post={post} />
            ))}
          </ul>
        )}

        {filtered.length === 0 ? <p className="empty">{t.blog.empty}</p> : null}
      </div>

      <aside className="home-side">
        <SiteAside />
      </aside>
    </div>
  );
}
