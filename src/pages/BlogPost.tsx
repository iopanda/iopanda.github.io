import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { useEffect, useMemo } from 'react';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { postFor, postsFor } from '../content/posts';
import { formatDate, localize, switchLocalePath, useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';
import { collectHeadings } from '../lib/toc';
import Toc from '../components/Toc';
import KnowledgeGraph from '../components/KnowledgeGraph';
import { buildLocalGraph } from '../lib/graph';

export default function BlogPost() {
  const locale = useLocale();
  const t = useStrings();
  const { slug } = useParams();
  const post = postFor(locale, slug);
  const list = postsFor(locale);
  const base = localize('/blog', locale);
  usePageMeta(post?.title ?? t.post.missing.title, post?.summary);

  const headings = useMemo(() => (post ? collectHeadings(post.body) : []), [post]);

  // 本地图谱：当前这篇 + 分类 + 标签 + 共享标签的手记
  const local = useMemo(
    () => (post ? buildLocalGraph(post, list, t.categories, base) : null),
    [post, list, t, base],
  );

  // 换文章时把滚动位置重置到标题
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [slug]);

  // 给正文的 h2 / h3 补上 id，目录靠它跳转（顺序与 collectHeadings 一致）
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>('.prose h2, .prose h3');
    elements.forEach((element, index) => {
      const item = headings[index];
      if (item) element.id = item.id;
    });

    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    if (!hash) return;
    const target = document.getElementById(hash);
    if (target) target.scrollIntoView({ block: 'start' });
  }, [headings]);

  if (!post) {
    return (
      <div className="frame">
        <div className="col">
          <header className="page-head">
            <p className="kicker">{t.post.missing.kicker}</p>
            <h1 className="page-title">{t.post.missing.title}</h1>
            <p className="page-lede">{t.post.missing.lede}</p>
          </header>
          <div className="filters">
            <Link className="filter" to={localize('/blog', locale)}>
              {t.post.missing.back}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const index = list.findIndex((candidate) => candidate.slug === post.slug);
  const newer = index > 0 ? list[index - 1] : undefined;
  const older = index >= 0 && index < list.length - 1 ? list[index + 1] : undefined;
  return (
    <div className="frame article-frame">
      <div className="col">
        <article lang={post.translated ? undefined : 'zh-CN'}>
          <header className="article-head">
            <p className="kicker">
              <Link to={`${base}?c=${post.category}`}>{t.categories[post.category].name}</Link>
            </p>
            <h1 className="article-title">{post.title}</h1>
            <div className="article-meta">
              <span>{formatDate(post.date, locale)}</span>
              <span>{t.post.minutes(post.readingMinutes)}</span>
            </div>
          </header>

          {post.translated ? null : (
            <p className="translated-note">
              {t.post.onlyZh}{' '}
              <Link to={switchLocalePath(`${base}/${post.slug}`, 'zh')}>{t.post.readZh}</Link>
            </p>
          )}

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
            <Link className="back" to={base}>
              {t.post.back}
            </Link>
          </footer>
        </article>

        <nav className="post-nav" aria-label={t.post.older}>
          {older ? (
            <Link to={`${base}/${older.slug}`}>
              <span className="dir">
                ← {t.post.older}
              </span>
              <span className="link">{older.title}</span>
            </Link>
          ) : null}
          {newer ? (
            <Link to={`${base}/${newer.slug}`} className="next">
              <span className="dir">
                {t.post.newer} →
              </span>
              <span className="link">{newer.title}</span>
            </Link>
          ) : null}
        </nav>

        {local ? (
          <section className="local-graph" aria-labelledby="local-graph-title">
            <div className="section-head">
              <h2 className="section-label" id="local-graph-title">
                {t.graph.local}
              </h2>
              <Link className="section-more" to={localize('/graph', locale)}>
                {t.graph.open}
              </Link>
            </div>
            <p className="local-graph-hint">{t.graph.localHint}</p>
            <KnowledgeGraph
              nodes={local.nodes}
              links={local.links}
              resetLabel={t.graph.reset}
              ariaLabel={t.graph.aria}
              kindLabels={t.graph.legend}
              variant="local"
            />
          </section>
        ) : null}
      </div>

      <Toc items={headings} />
    </div>
  );
}
