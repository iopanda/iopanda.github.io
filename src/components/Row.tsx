import { Link } from 'react-router-dom';
import { formatDate, localize, useLocale, useStrings } from '../i18n';
import type { Post } from '../content/posts';

const arrow = (
  <svg className="row-arrow" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
    <path d="M1.5 6h9M6.6 2.4 10.2 6l-3.6 3.6" />
  </svg>
);

/** 列表行：箭头 + 标题 + 右侧元信息，手记页与首页共用。 */
export function PostRow({ post }: { post: Post }) {
  const locale = useLocale();
  const t = useStrings();

  return (
    <li>
      <Link className="row" to={localize(`/blog/${post.slug}`, locale)}>
        {arrow}
        <span className="row-title">{post.title}</span>
        <span className="row-meta">
          {formatDate(post.date, locale)} · {t.post.minutes(post.readingMinutes)}
        </span>
      </Link>
    </li>
  );
}

export function Rows({ children }: { children: React.ReactNode }) {
  return <ul className="rows">{children}</ul>;
}
