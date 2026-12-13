import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import KnowledgeGraph, { type GraphLink, type GraphNode } from './KnowledgeGraph';
import { localize, useLocale, useStrings } from '../i18n';

type Graph = { nodes: GraphNode[]; links: GraphLink[] };

type Props = {
  open: boolean;
  onClose: () => void;
  local: Graph;
  full: Graph;
  title: string;
};

/**
 * 图谱大号模态框：默认看这篇的邻域，可切到全站图；拖动、缩放、点节点都可以。
 * Esc / 点遮罩 / 右上角关闭；打开时锁住页面滚动。
 */
export default function GraphModal({ open, onClose, local, full, title }: Props) {
  const t = useStrings();
  const locale = useLocale();
  const [view, setView] = useState<'local' | 'full'>('local');
  const closeRef = useRef<HTMLButtonElement>(null);

  // 每次打开都回到「本地」，避免上次停在别的视图
  useEffect(() => {
    if (open) setView('local');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const graph = view === 'local' ? local : full;

  return createPortal(
    <div
      className="graph-modal"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="graph-modal-panel" role="dialog" aria-modal="true" aria-label={t.graph.local}>
        <header className="graph-modal-head">
          <div className="graph-modal-title">
            <p className="kicker">{t.graph.title.toLowerCase()}</p>
            <h2>{view === 'local' ? title : t.graph.fullGraph}</h2>
          </div>
          <button
            type="button"
            className="graph-modal-close"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.graph.close}
          >
            ×
          </button>
        </header>

        <div className="graph-modal-tabs" role="tablist" aria-label={t.graph.title}>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'local'}
            className={view === 'local' ? 'is-active' : undefined}
            onClick={() => setView('local')}
          >
            {t.graph.local}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'full'}
            className={view === 'full' ? 'is-active' : undefined}
            onClick={() => setView('full')}
          >
            {t.graph.fullGraph}
          </button>
        </div>

        <KnowledgeGraph
          key={view}
          nodes={graph.nodes}
          links={graph.links}
          resetLabel={t.graph.reset}
          ariaLabel={t.graph.aria}
          kindLabels={t.graph.legend}
        />

        <footer className="graph-modal-foot">
          <p>{t.graph.hint}</p>
          <Link to={localize('/graph', locale)} className="graph-modal-link">
            {t.graph.open} ↗
          </Link>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
