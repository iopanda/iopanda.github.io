import { Link } from 'react-router-dom';
import { postByPath, postsFor } from '../content/posts';
import type { Post } from '../content/posts';
import { formatDate, localize, switchLocalePath, useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';
import { collectHeadings } from '../lib/toc';
import Toc from '../components/Toc';
import GraphPeek from '../components/GraphPeek';
import GraphModal from '../components/GraphModal';
import Mermaid from '../components/Mermaid';
import { buildGraph, buildLocalGraph } from '../lib/graph';
import { loadBody } from '../content/bodies';
import { categories } from '../site.config';
import { sectionChain, sectionName } from '../content/sections';
import { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export default function BlogPost({ post }: { post: Post }) {
  const locale = useLocale();
  const t = useStrings();
  const list = postsFor(locale);
  const base = localize('/blog', locale);
  usePageMeta(post.title, post.summary);

  // 正文单独一个 chunk，进来之后才拉
  const [body, setBody] = useState('');
  useEffect(() => {
    let alive = true;
    setBody('');
    loadBody(post.locale, post.id)
      .then((text) => {
        if (alive) setBody(text);
      })
      .catch((error: unknown) => {
        console.error(error);
      });
    return () => {
      alive = false;
    };
  }, [post.locale, post.id]);

  const headings = useMemo(() => collectHeadings(body), [body]);

  // 本地图谱：当前这篇 + 分类 + 标签 + 同分类或共享标签的手记
  const local = useMemo(() => buildLocalGraph(post, list, t.categories, base), [post, list, t, base]);
  // 模态框里的「全站」视图与 /graph 同源
  const full = useMemo(() => buildGraph(list, categories, t.categories, base), [list, t, base]);
  const [graphOpen, setGraphOpen] = useState(false);

  // 换文章时把滚动位置重置到标题
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [post.id]);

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

  const index = list.findIndex((candidate) => candidate.id === post.id);
  const newer = index > 0 ? list[index - 1] : undefined;
  const older = index >= 0 && index < list.length - 1 ? list[index + 1] : undefined;

  const chain = post.path.length > 2 ? sectionChain(post.path.slice(1, -1)) : [];

  return (
    <>
      <div className="frame article-frame">
        <div className="col">
          <article lang={post.translated ? undefined : 'zh-CN'}>
            <header className="article-head">
              {chain.length > 0 ? (
                <p className="kicker">
                  {chain.map((section, position) => (
                    <span key={section.path}>
                      {position > 0 ? ' / ' : ''}
                      {sectionName(section, locale)}
                    </span>
                  ))}
                </p>
              ) : null}
              <h1 className="article-title">{post.title}</h1>
              <div className="article-meta">
                <span>{formatDate(post.date, locale)}</span>
                <span>{t.post.minutes(post.readingMinutes)}</span>
              </div>
            </header>

            {post.translated ? null : (
              <p className="translated-note">
                {t.post.onlyZh}{' '}
                <Link to={switchLocalePath(`${base}/${post.id}`, 'zh')}>{t.post.readZh}</Link>
              </p>
            )}

            {local ? (
              <button
                type="button"
                className="graph-open-mobile"
                onClick={() => setGraphOpen(true)}
                aria-haspopup="dialog"
              >
                {t.graph.local} <span aria-hidden="true">↗</span>
              </button>
            ) : null}

            <div className="prose">
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex, rehypeHighlight]}
                components={{
                  code({ className, children, ...props }) {
                    const text = String(children).replace(/\n$/, '');
                    if (/language-mermaid/.test(className ?? '')) {
                      return <Mermaid chart={text} />;
                    }
                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  },
                }}
              >
                {body}
              </ReactMarkdown>
            </div>

            <footer className="article-foot">
              {post.keywords.length > 0 ? (
                <ul className="keywords" aria-label={t.section.keywords}>
                  {post.keywords.map((keyword) => (
                    <li key={keyword}>{keyword}</li>
                  ))}
                </ul>
              ) : (
                post.tags.map((tag) => (
                  <span key={tag} className="tag">
                    {tag}
                  </span>
                ))
              )}
              <Link className="back" to={base}>
                {t.post.back}
              </Link>
            </footer>
          </article>

          <nav className="post-nav" aria-label={t.post.older}>
            {older ? (
              <Link to={`${base}/${older.id}`}>
                <span className="dir">← {t.post.older}</span>
                <span className="link">{older.title}</span>
              </Link>
            ) : null}
            {newer ? (
              <Link to={`${base}/${newer.id}`} className="next">
                <span className="dir">{t.post.newer} →</span>
                <span className="link">{newer.title}</span>
              </Link>
            ) : null}
          </nav>
        </div>

        <aside className="article-side">
          {local ? (
            <GraphPeek nodes={local.nodes} links={local.links} onOpen={() => setGraphOpen(true)} />
          ) : null}
          <Toc items={headings} />
        </aside>
      </div>

      {local ? (
        <GraphModal
          open={graphOpen}
          onClose={() => setGraphOpen(false)}
          local={local}
          full={full}
          title={post.title}
        />
      ) : null}
    </>
  );
}

/** 旧的 /blog/<slug> 路径由 Splat 路由传给这里；单段路径直接当文章处理 */
export function legacyPost(locale: 'zh' | 'en', slug: string): Post | undefined {
  return postByPath(locale, [slug]);
}
