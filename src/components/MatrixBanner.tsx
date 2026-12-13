import { useEffect, useMemo, useState } from 'react';

const LINES = ['Wake up, Neo...', 'The Matrix has you...', 'Follow the white rabbit.'];
const FULL = `${LINES.join('\n')}\n\n> knock, knock.`;
const GLYPHS = '01アイウエオカキクケコサシスセソタチツテト';

type Props = {
  onDismiss: () => void;
};

/** 首页彩蛋：暗色模式下 10% 概率出现的 Matrix 开场白，打字机效果，点击或 Esc 退出。 */
export default function MatrixBanner({ onDismiss }: Props) {
  const reduced = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );
  const [count, setCount] = useState(() => (reduced ? FULL.length : 0));
  const done = count >= FULL.length;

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

    timer = window.setTimeout(step, 420);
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

  // 打完字后自动收场，别挡住正常内容太久
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(onDismiss, 7000);
    return () => window.clearTimeout(timer);
  }, [done, onDismiss]);

  const columns = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: `${i * 5.4 + Math.random() * 3}%`,
        delay: `-${(Math.random() * 7).toFixed(2)}s`,
        duration: `${(5 + Math.random() * 6).toFixed(2)}s`,
        opacity: 0.25 + Math.random() * 0.5,
        text: Array.from({ length: 9 }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join(
          '\n',
        ),
      })),
    [],
  );

  return (
    <section className="matrix" onClick={onDismiss} aria-label="彩蛋：Wake up, Neo">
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

      <div className="wrap matrix-inner">
        <p className="matrix-tag">system &gt; trace route /neo</p>
        <pre className="matrix-term">
          {FULL.slice(0, count)}
          {done ? null : <span className="matrix-cursor" aria-hidden="true" />}
        </pre>
        <p className="matrix-hint">
          {done ? '点击任意处继续 · Esc 关闭' : '接上了……'}
        </p>
      </div>
    </section>
  );
}
