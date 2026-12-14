import { Navigate, useParams } from 'react-router-dom';
import { postByPath } from '../content/posts';
import { sectionFor } from '../content/sections';
import { localize, useLocale } from '../i18n';
import BlogPost from './BlogPost';
import SectionPage from './SectionPage';
import NotFound from './NotFound';

/**
 * /blog/* 的分发器。
 *
 * - /blog/<slug>                      老文章
 * - /blog/ai-basics/<section...>      栏目页
 * - /blog/ai-basics/<section...>/<NN> 迁移过来的文章
 */
export default function BlogRoute() {
  const { '*': splat } = useParams();
  const locale = useLocale();
  const segments = (splat ?? '').split('/').filter(Boolean);

  if (segments.length === 0) return <NotFound />;

  const post = postByPath(locale, segments);
  if (post) return <BlogPost post={post} />;

  if (segments[0] === 'ai-basics') {
    if (segments.length === 1) {
      return <Navigate replace to={`${localize('/blog', locale)}?c=ai-basics`} />;
    }
    const sectionPath = segments.slice(1);
    if (sectionFor(sectionPath)) return <SectionPage sectionPath={sectionPath} />;
  }

  return <NotFound />;
}
