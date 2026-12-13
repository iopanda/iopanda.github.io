import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { formatDate, postBySlug } from '../content/posts';
import { categoryBySlug } from '../site.config';
import { usePageMeta } from '../lib/meta';
import NotFound from './NotFound';

export default function BlogPost() {
  const { slug } = useParams();
  const post = slug ? postBySlug.get(slug) : undefined;
  usePageMeta(post?.title, post?.summary);

  if (!post) return <NotFound />;

  const category = categoryBySlug.get(post.category);

  return (
    <div className="wrap">
      <div className="post-layout">
        <article className="post">
          <Link to="/blog" className="back-link">
            ← 手记
          </Link>

          <header className="post-header">
            {category ? (
              <Link className="chip chip-accent" to={`/blog?c=${category.slug}`}>
                {category.name}
              </Link>
            ) : null}
            <h1 className="post-title-main">{post.title}</h1>
            <p className="post-meta">
              <time dateTime={post.date}>{formatDate(post.date)}</time>
              <span aria-hidden="true">·</span>
              <span>约 {post.readingMinutes} 分钟</span>
            </p>
          </header>

          <div className="prose">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
              {post.body}
            </ReactMarkdown>
          </div>

          {post.tags.length > 0 ? (
            <footer className="post-tags">
              {post.tags.map((tag) => (
                <span key={tag} className="chip">
                  #{tag}
                </span>
              ))}
            </footer>
          ) : null}
        </article>

        <aside className="post-side">
          <div className="side-block">
            <span className="side-label">发布</span>
            <time dateTime={post.date}>{formatDate(post.date)}</time>
          </div>
          {category ? (
            <div className="side-block">
              <span className="side-label">分类</span>
              <Link to={`/blog?c=${category.slug}`}>{category.name}</Link>
            </div>
          ) : null}
          <div className="side-block">
            <span className="side-label">阅读</span>
            <span>约 {post.readingMinutes} 分钟</span>
          </div>
          {post.tags.length > 0 ? (
            <div className="side-block">
              <span className="side-label">标签</span>
              <span className="side-tags">
                {post.tags.map((tag) => `#${tag}`).join(' ')}
              </span>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
