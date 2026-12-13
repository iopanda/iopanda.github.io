import KnowledgeGraph, { type GraphLink, type GraphNode } from './KnowledgeGraph';
import { useStrings } from '../i18n';

type Props = {
  nodes: GraphNode[];
  links: GraphLink[];
  onOpen: () => void;
};

/**
 * 文章目录上方的本地图谱缩略图：画着当前这篇的邻域，点一下展开大号模态框。
 */
export default function GraphPeek({ nodes, links, onOpen }: Props) {
  const t = useStrings();

  return (
    <button
      type="button"
      className="graph-peek"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={`${t.graph.local} — ${t.graph.expand}`}
    >
      <KnowledgeGraph
        nodes={nodes}
        links={links}
        resetLabel={t.graph.reset}
        ariaLabel={t.graph.aria}
        kindLabels={t.graph.legend}
        variant="mini"
        height={150}
      />
      <span className="graph-peek-label">
        {t.graph.local} <span aria-hidden="true">↗</span>
      </span>
    </button>
  );
}
