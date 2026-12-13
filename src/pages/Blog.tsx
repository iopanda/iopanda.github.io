import { Link, useSearchParams } from 'react-router-dom';
import { categories } from '../site.config';
import { posts } from '../content/posts';
import { usePageMeta } from '../lib/meta';
import { PostRow } from '../components/Row';

const categoryName = new Map(categories.map((c) => [c.slug as string, c.name]));

export default function Blog() {
  usePageMeta('手记', '关于 AI、架构与工程管理的笔记。');

  const [params] = useSearchParams();
  const requested = params.get('c');
  const active = requested && categoryName.has(requested) ? requested : 'all';

  const groups = categories.map((category) => ({
    ...category,
    list: posts.filter((post) => post.category === category.slug),
  }));

  const filtered = active === 'all' ? posts : (groups.find((g) => g.slug === active)?.list ?? []);

  return (
    <div className="frame">
      <div className="col">
        <header className="page-head">
          <p className="kicker">writing</p>
          <h1 className="page-title">手记</h1>
          <p className="page-lede">
            {posts.length} 篇，按时间倒序。分类只是为了好找，不是为了划清界限。
          </p>
        </header>

        <nav className="filters" aria-label="按分类筛选">
          <Link className={active === 'all' ? 'filter is-active' : 'filter'} to="/blog">
            全部 <span>{posts.length}</span>
          </Link>
          {groups.map((group) => (
            <Link
              key={group.slug}
              className={active === group.slug ? 'filter is-active' : 'filter'}
              to={`/blog?c=${group.slug}`}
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

        {filtered.length === 0 ? <p className="empty">这一栏还空着。</p> : null}
      </div>
    </div>
  );
}
