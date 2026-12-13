import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { useEffect } from 'react';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { categories } from '../site.config';
import { formatDate, postBySlug, posts } from '../content/posts';
import { usePageMeta } from '../lib/meta';

const categoryName = new Map(categories.map((c) => [c.slug as string, c.name]));

export default function BlogPost() {
  const { slug } = useParams();
  const post = slug ? postBySlug.get(slug) : undefined;
  usePageMeta(post?.title ?? '未找到', post?.summary);

  // 换文章时把滚动位置重置到标题
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [slug]);

  if (!post) {
    return (
      <div className="frame">
        <div className="col">
          <header className="page-head">
            <p className="kicker">404</p>
            <h1 className="page-title">没有这篇手记</h1>
            <p className="page-lede">可能是链接写错了，也可能它还在草稿里。</p>
          </header>
          <div className="filters">
            <Link className="filter" to="/blog">
              回到手记列表
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const index = posts.findIndex((candidate) => candidate.slug === post.slug);
  const newer = index > 0 ? posts[index - 1] : undefined;
  const older = index >= 0 && index < posts.length - 1 ? posts[index + 1] : undefined;

  return (
    <div className="frame">
      <div className="col">
        <article>
          <header className="article-head">
            <p className="kicker">
              <Link to={`/blog?c=${post.category}`}>{categoryName.get(post.category)}</Link>
            </p>
            <h1 className="article-title">{post.title}</h1>
            <div className="article-meta">
              <span>{formatDate(post.date)}</span>
              <span>{post.readingMinutes} 分钟阅读</span>
            </div>
          </header>

          <div className="prose">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
              {post.body}
            </ReactMarkdown>
          </div>

          <footer className="article-foot">
            {post.tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
            <Link className="back" to="/blog">
              全部手记
            </Link>
          </footer>
        </article>

        <nav className="post-nav" aria-label="相邻文章">
          {older ? (
            <Link to={`/blog/${older.slug}`}>
              <span className="dir">← 更早</span>
              <span className="link">{older.title}</span>
            </Link>
          ) : null}
          {newer ? (
            <Link to={`/blog/${newer.slug}`} className="next">
              <span className="dir">更新 →</span>
              <span className="link">{newer.title}</span>
            </Link>
          ) : null}
        </nav>
      </div>
    </div>
  );
}
