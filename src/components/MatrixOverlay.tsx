import { useEffect, useMemo, useState } from 'react';

const LINES = ['Wake up, Neo...', 'The Matrix has you...', 'Follow the white rabbit.'];
const FULL = `${LINES.join('\n')}\n\n> knock, knock.`;
const GLYPHS = '01アイウエオカキクケコサシスセソタチツテト';

type Props = {
  onDismiss: () => void;
};

/**
 * 全屏彩蛋：暗色模式下 10% 概率出现，盖住整页，打字机效果。
 * 点击任意处、Esc / Enter / 空格、或打完字 7 秒后收起。
 */
export default function MatrixOverlay({ onDismiss }: Props) {
  const reduced = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );
  const [count, setCount] = useState(() => (reduced ? FULL.length : 0));
  const done = count >= FULL.length;

  // 打开期间锁住页面滚动
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('is-matrix');
    return () => root.classList.remove('is-matrix');
  }, []);

  // 逐字打出，换行处多停一拍
  useEffect(() => {
    if (reduced) return;
    let index = 0;
    let timer = 0;

    const step = () => {
      index += 1;
      setCount(index);
      if (index >= FULL.length) return;
      const char = FULL[index - 1] ?? '';
      timer = window.setTimeout(step, char === '\n' ? 240 : 34 + Math.random() * 30);
    };

    timer = window.setTimeout(step, 460);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  // 打完字后自动收场，别挡太久
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(onDismiss, 7000);
    return () => window.clearTimeout(timer);
  }, [done, onDismiss]);

  const columns = useMemo(() => {
    const total = window.innerWidth < 700 ? 22 : 48;
    const step = 100 / total;
    return Array.from({ length: total }, (_, i) => ({
      left: `${(i * step + Math.random() * step * 0.6).toFixed(2)}%`,
      delay: `-${(Math.random() * 9).toFixed(2)}s`,
      duration: `${(7 + Math.random() * 8).toFixed(2)}s`,
      opacity: 0.62 + Math.random() * 0.38,
      text: Array.from({ length: 36 }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join(
        '\n',
      ),
    }));
  }, []);

  return (
    <div
      className="matrix"
      role="dialog"
      aria-modal="true"
      aria-label="彩蛋：Wake up, Neo"
      onClick={onDismiss}
    >
      <div className="matrix-rain" aria-hidden="true">
        {columns.map((column, index) => (
          <span
            key={index}
            className="matrix-col"
            style={{
              left: column.left,
              animationDelay: column.delay,
              animationDuration: column.duration,
              opacity: column.opacity,
            }}
          >
            {column.text}
          </span>
        ))}
      </div>
      <div className="matrix-scan" aria-hidden="true" />

      <div className="matrix-inner">
        <p className="matrix-tag">system &gt; trace route /neo</p>
        <pre className="matrix-term">
          {FULL.slice(0, count)}
          {done ? null : <span className="matrix-cursor" aria-hidden="true" />}
        </pre>
        <p className="matrix-hint">{done ? 'click anywhere to continue · Esc to close' : 'tracing…'}</p>
      </div>
    </div>
  );
}
