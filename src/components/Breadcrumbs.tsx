import { Link, useLocation } from 'react-router-dom';
import { postFor } from '../content/posts';
import { categories, type CategorySlug } from '../site.config';
import { localize, useLocale, useStrings } from '../i18n';

type Crumb = { label: string; to?: string };

function isCategory(value: string): value is CategorySlug {
  return (categories as readonly string[]).includes(value);
}

/**
 * 全局面包屑：永远从 Home 开始，逐级到当前页面。
 *
 * 路由和内容都已经是编译期确定的，所以这里只做纯函数式的拼装，
 * 不额外维护一份「页面层级」配置。
 */
export default function Breadcrumbs() {
  const { pathname, search } = useLocation();
  const locale = useLocale();
  const t = useStrings();

  const bare = pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  if (bare === '/') return null;

  const blogBase = localize('/blog', locale);
  const crumbs: Crumb[] = [{ label: t.crumbs.home, to: localize('/', locale) }];

  if (bare === '/blog') {
    crumbs.push({ label: t.nav.blog, to: blogBase });
    const filter = new URLSearchParams(search).get('c');
    if (filter && isCategory(filter)) crumbs.push({ label: t.categories[filter].name });
  } else if (bare.startsWith('/blog/')) {
    const post = postFor(locale, decodeURIComponent(bare.slice('/blog/'.length)));
    crumbs.push({ label: t.nav.blog, to: blogBase });
    if (post) {
      crumbs.push({ label: t.categories[post.category].name, to: `${blogBase}?c=${post.category}` });
      crumbs.push({ label: post.title });
    } else {
      crumbs.push({ label: t.post.missing.title });
    }
  } else if (bare === '/projects') {
    crumbs.push({ label: t.nav.projects });
  } else if (bare === '/graph') {
    crumbs.push({ label: t.nav.graph });
  } else {
    crumbs.push({ label: '404' });
  }

  return (
    <nav className="crumbs frame" aria-label={t.crumbs.aria}>
      <ol>
        {crumbs.map((crumb, index) => (
          <li key={`${crumb.label}-${index}`}>
            {crumb.to ? (
              <Link to={crumb.to}>{crumb.label}</Link>
            ) : (
              <span aria-current="page">{crumb.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
