import { Link, useSearchParams } from 'react-router-dom';
import { formatDate, posts, postsByCategory } from '../content/posts';
import { categories, type CategorySlug } from '../site.config';
import { usePageMeta } from '../lib/meta';

function isCategory(value: string | null): value is CategorySlug {
  return categories.some((category) => category.slug === value);
}

export default function Blog() {
  usePageMeta('手记', '按类别归档的学习与做事记录：AI 基础、架构方法、企业管理、碎碎念。');
  const [params, setParams] = useSearchParams();
  const raw = params.get('c');
  const active = isCategory(raw) ? raw : null;
  const grouped = postsByCategory();

  const visible = active ? categories.filter((category) => category.slug === active) : categories;
  const trimmed = visible
    .map((category) => ({ category, items: grouped.get(category.slug) ?? [] }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="eyebrow">手记</p>
        <h1 className="page-title">按类别归档</h1>
        <p className="page-lede">
          共 {posts.length} 篇，四个方向：AI 基础、架构方法、企业管理、碎碎念。
        </p>
      </header>

      <div className="blog-layout">
        <aside className="blog-side">
          <p className="side-label">分类</p>
          <div className="tabs" role="tablist" aria-label="文章分类">
            <button
              type="button"
              role="tab"
              aria-selected={active === null}
              className={active === null ? 'tab is-active' : 'tab'}
              onClick={() => setParams({}, { replace: true })}
            >
              全部
              <span className="tab-count">{posts.length}</span>
            </button>
            {categories.map((category) => {
              const count = grouped.get(category.slug)?.length ?? 0;
              return (
                <button
                  key={category.slug}
                  type="button"
                  role="tab"
                  aria-selected={active === category.slug}
                  className={active === category.slug ? 'tab is-active' : 'tab'}
                  onClick={() => setParams({ c: category.slug }, { replace: true })}
                >
                  {category.name}
                  <span className="tab-count">{count}</span>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="blog-main">
          {trimmed.length === 0 ? (
            <p className="empty">这个类别还没有文章。</p>
          ) : (
            <div className="groups">
              {trimmed.map(({ category, items }) => (
                <section key={category.slug} className="group">
                  <header className="group-head">
                    <h2>{category.name}</h2>
                    <p>{category.blurb}</p>
                  </header>
                  <ul className="post-list">
                    {items.map((post) => (
                      <li key={post.slug} className="post-row">
                        <Link to={`/blog/${post.slug}`} className="post-link">
                          <span className="post-title">{post.title}</span>
                          <span className="post-stamp">
                            <span className="post-date">{formatDate(post.date)}</span>
                            <span className="post-min">{post.readingMinutes} 分钟</span>
                          </span>
                          {post.summary ? <span className="post-summary">{post.summary}</span> : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
