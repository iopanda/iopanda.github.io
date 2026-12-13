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
    </div>
  );
}
