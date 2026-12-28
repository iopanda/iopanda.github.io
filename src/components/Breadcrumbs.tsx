import { Link, useLocation } from 'react-router-dom';
import { postByPath } from '../content/posts';
import { sectionChain, sectionFor, sectionName } from '../content/sections';
import { categories, type CategorySlug } from '../site.config';
import { localize, useLocale, useStrings } from '../i18n';

type Crumb = { label: string; to?: string };

function isCategory(value: string): value is CategorySlug {
  return (categories as readonly string[]).includes(value);
}

/**
 * 全局面包屑：永远从 Home 开始，逐级到当前页面。
 * 栏目层级直接从内容路径推出来，不额外维护一份页面树。
 */
export default function Breadcrumbs() {
  const { pathname, search } = useLocation();
  const locale = useLocale();
  const t = useStrings();

  const bare = pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  if (bare === '/') return null;

  const blogBase = localize('/blog', locale);
  const crumbs: Crumb[] = [{ label: t.crumbs.home, to: localize('/', locale) }];
  const pushSections = (path: string[]) => {
    for (const section of sectionChain(path)) {
      crumbs.push({
        label: sectionName(section, locale),
        to: `${blogBase}/ai-basics/${section.path}`,
      });
    }
  };

  if (bare === '/blog') {
    crumbs.push({ label: t.nav.blog, to: blogBase });
    const filter = new URLSearchParams(search).get('c');
    if (filter && isCategory(filter)) crumbs.push({ label: t.categories[filter].name });
  } else if (bare.startsWith('/blog/')) {
    const rest = decodeURIComponent(bare.slice('/blog/'.length))
      .split('/')
      .filter(Boolean);
    crumbs.push({ label: t.nav.blog, to: blogBase });

    const post = postByPath(locale, rest);
    if (post) {
      crumbs.push({
        label: t.categories[post.category].name,
        to: `${blogBase}?c=${post.category}`,
      });
      if (post.path.length > 2) pushSections(post.path.slice(1, -1));
      crumbs.push({ label: post.title });
    } else if (rest[0] === 'ai-basics' && rest.length > 1 && sectionFor(rest.slice(1))) {
      crumbs.push({ label: t.categories['ai-basics'].name, to: `${blogBase}?c=ai-basics` });
      pushSections(rest.slice(1));
    } else {
      crumbs.push({ label: t.post.missing.title });
    }
  } else if (bare === '/projects') {
    crumbs.push({ label: t.nav.projects });
  } else if (bare === '/graph') {
    crumbs.push({ label: t.nav.graph });
  } else if (bare === '/about') {
    crumbs.push({ label: t.nav.about });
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
