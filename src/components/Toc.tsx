import { useEffect, useRef, useState } from 'react';
import type { TocItem } from '../lib/toc';
import { useStrings } from '../i18n';

/**
 * 文章右侧的章节目录：滚动时高亮当前一节，点击平滑跳转。
 * 视口窄于 1100px 时由 CSS 隐藏（正文本身够短，不必再占一列）。
 */
export default function Toc({ items }: { items: TocItem[] }) {
  const t = useStrings();
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (items.length === 0) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      // 以视口上方 140px 为「当前读到哪」的分界线
      let current = items[0]!.id;
      for (const item of items) {
        const element = document.getElementById(item.id);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= 140) current = item.id;
        else break;
      }
      setActive(current);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [items]);

  // 目录太长时让当前项自己滚进可视区，不抢页面滚动
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector('.is-active a');
    if (!list || !current) return;
    const box = list.getBoundingClientRect();
    const link = current.getBoundingClientRect();
    if (link.top < box.top || link.bottom > box.bottom) {
      current.scrollIntoView({ block: 'nearest' });
    }
  }, [active]);

  if (items.length === 0) return null;

  return (
    <aside className="toc" aria-labelledby="toc-title">
      <p className="toc-title" id="toc-title">
        {t.toc}
      </p>
      <ol className="toc-list" ref={listRef}>
        {items.map((item) => (
          <li
            key={item.id}
            className={`toc-item level-${item.level}${active === item.id ? ' is-active' : ''}`}
          >
            <a
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                const target = document.getElementById(item.id);
                if (!target) return;
                setActive(item.id);
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                window.history.replaceState(null, '', `#${item.id}`);
              }}
            >
              {item.text}
            </a>
          </li>
        ))}
      </ol>
    </aside>
  );
}
