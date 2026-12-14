import { useEffect, useState } from 'react';
import { useTheme } from '../theme';

let counter = 0;

/**
 * mermaid 体积不小，只在真的出现图表时才异步加载。
 * 主题跟随当前配色，切换明暗后重新渲染。
 */
export default function Mermaid({ chart }: { chart: string }) {
  const { theme } = useTheme();
  const [svg, setSvg] = useState('');
  const [failed, setFailed] = useState(false);
  const [id] = useState(() => `mermaid-${(counter += 1)}`);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: theme === 'dark' ? 'dark' : 'neutral',
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        });
        const rendered = await mermaid.render(id, chart.trim());
        if (!cancelled) setSvg(rendered.svg);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chart, id, theme]);

  if (failed) {
    return (
      <pre className="mermaid-fallback">
        <code>{chart}</code>
      </pre>
    );
  }

  if (!svg) return <div className="mermaid-pending" aria-hidden="true" />;

  return <div className="mermaid" dangerouslySetInnerHTML={{ __html: svg }} />;
}
