import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export type GraphNode = {
  id: string;
  kind: 'post' | 'tag';
  label: string;
  href?: string;
  /** 手记用它放大圆点（按阅读时长），分类与标签固定 */
  weight: number;
  /** 连到它的线条数，用来放大标签字号 */
  degree?: number;
  /** 本地图谱里当前这篇：外面加一圈虚线环 */
  core?: boolean;
};

export type GraphLink = { source: string; target: string; weight?: number };

type Props = {
  nodes: GraphNode[];
  links: GraphLink[];
  resetLabel: string;
  ariaLabel: string;
  kindLabels: Record<GraphNode['kind'], string>;
  /** full = 整页；local = 文章页的邻域；mini = 首页入口 */
  variant?: 'full' | 'local' | 'mini';
  height?: number;
  /** 只有 /graph 整页开启全屏按钮 */
  allowFullscreen?: boolean;
  fullscreenLabel?: string;
  exitFullscreenLabel?: string;
};

type SimNode = GraphNode & {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
};

type Edge = { a: SimNode; b: SimNode; rest: number; w: number };

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function radiusOf(node: GraphNode): number {
  const base =
    node.kind === 'post' ? 4 + Math.min(node.weight, 12) * 0.45 : 3.4;
  return node.core ? base * 1.35 + 1 : base;
}

/**
 * Obsidian 风格的知识图谱。
 *
 * 纯 canvas + 手写力导向：斥力把节点推开，边当弹簧拉回来，中间再加一点向心力。
 * 交互：拖节点、拖背景平移、滚轮缩放、双击重排；悬停高亮相邻节点并让链路发亮。
 */
export default function KnowledgeGraph({
  nodes,
  links,
  resetLabel,
  ariaLabel,
  kindLabels,
  variant = 'full',
  height,
  allowFullscreen = false,
  fullscreenLabel = 'Full screen',
  exitFullscreenLabel = 'Exit full screen',
}: Props) {
  const interactive = variant !== 'mini';
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const navigate = useNavigate();
  const [hovered, setHovered] = useState<GraphNode | null>(null);
  const resetRef = useRef<() => void>(() => {});
  const [fullscreenMode, setFullscreenMode] = useState<'native' | 'fallback' | null>(null);
  const fullscreenModeRef = useRef<'native' | 'fallback' | null>(null);
  const fullscreenApiRef = useRef<{ prepare: () => void; sync: () => void } | null>(null);
  const requestTokenRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

    // ---------- 数据 ----------
    // 同一 slug 的文章在旧版里会撞 id；这里按 id 去重，重复的节点只画一次
    const seenIds = new Set<string>();
    const uniqueNodes = nodes.filter((node) => {
      if (seenIds.has(node.id)) return false;
      seenIds.add(node.id);
      return true;
    });
    // 点越多，世界坐标里铺得越开：在缩放不变的前提下，屏幕上的密度才不会被稀释
    const spread = variant === 'mini' ? 1 : Math.min(2.4, Math.max(1, Math.sqrt(uniqueNodes.length / 120)));

    const sim: SimNode[] = uniqueNodes.map((node, index) => {
      const angle = index * GOLDEN;
      const radius = (70 + Math.sqrt(index + 1) * 34) * spread;
      return {
        ...node,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
        r: radiusOf(node),
      };
    });
    const byId = new Map(sim.map((node) => [node.id, node]));
    const seenEdges = new Set<string>();
    const edges: Edge[] = links
      .filter((link) => {
        const key = link.source < link.target ? `${link.source}|${link.target}` : `${link.target}|${link.source}`;
        if (seenEdges.has(key)) return false;
        seenEdges.add(key);
        return true;
      })
      .map((link) => {
        const a = byId.get(link.source);
        const b = byId.get(link.target);
        if (!a || !b) return null;
        return {
          a,
          b,
          rest: (a.kind === 'post' || b.kind === 'post' ? 170 : 120) * spread,
          w: link.weight ?? 1,
        };
      })
      .filter((edge): edge is Edge => edge !== null);

    // 标签太多会糊成一片：按连接数取前 N 个，缩略图里再少一些
    const labelBudget = variant === 'mini' ? 10 : sim.length > 140 ? 70 : sim.length;
    const prominent = new Set(
      [...sim]
        .sort((a, b) => (b.degree ?? 0) - (a.degree ?? 0))
        .slice(0, labelBudget)
        .map((node) => node.id),
    );

    // ---------- 画布 ----------
    let width = 0;
    let height = 0;
    let dpr = 1;
    const view = { zoom: 1, px: 0, py: 0 };
    let alpha = 1;
    let userAdjusted = false;
    let fitTimer = 0;
    let frame = 0;
    let started = performance.now();
    let needsDraw = true;
    let lastDataset = 0;
    let settled = false;
    let fullscreenLayout = false;
    let fullscreenSaved: {
      view: { zoom: number; px: number; py: number };
      width: number;
      height: number;
    } | null = null;
    let lastRestoredSize: { width: number; height: number } | null = null;
    let suppressFitUntil = 0;

    let hover: SimNode | null = null;
    let moved = false;
    let drag: { node: SimNode; dx: number; dy: number; tx: number; ty: number } | null = null;
    let pan: { x: number; y: number; px: number; py: number } | null = null;

    const palette = () => {
      const cs = getComputedStyle(document.documentElement);
      const read = (name: string) => cs.getPropertyValue(name).trim();
      return {
        ink: read('--ink'),
        body: read('--body'),
        muted: read('--muted'),
        accent: read('--accent'),
        hairline: read('--hairline'),
        edge: read('--edge'),
        panel: read('--panel'),
      };
    };
    let color = palette();

    const resize = () => {
      const box = wrap.getBoundingClientRect();
      // 用内容盒尺寸（clientWidth/Height 不含 1px 边框），让画布严格贴合舞台
      const measuredWidth = wrap.clientWidth || box.width;
      const measuredHeight = wrap.clientHeight || box.height;
      width = Math.max(1, Math.round(measuredWidth));
      height = Math.max(1, Math.round(measuredHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      needsDraw = true;
    };

    const toWorld = (sx: number, sy: number) => ({
      x: (sx - width / 2 - view.px) / view.zoom,
      y: (sy - height / 2 - view.py) / view.zoom,
    });

    const hitTest = (sx: number, sy: number): SimNode | null => {
      const point = toWorld(sx, sy);
      const slack = 10 / view.zoom;
      let best: SimNode | null = null;
      let bestDistance = Infinity;
      for (const node of sim) {
        const distance = Math.hypot(node.x - point.x, node.y - point.y);
        if (distance <= node.r + slack && distance < bestDistance) {
          best = node;
          bestDistance = distance;
        }
      }
      return best;
    };

    /** 关掉模拟后把视野对准整张图 */
    const fitView = () => {
      if (sim.length === 0) return;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const node of sim) {
        minX = Math.min(minX, node.x - node.r);
        minY = Math.min(minY, node.y - node.r);
        maxX = Math.max(maxX, node.x + node.r);
        maxY = Math.max(maxY, node.y + node.r);
      }
      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);
      const zoom = Math.min((width * 0.85) / spanX, (height * 0.85) / spanY, 2.2);
      view.zoom = Math.max(0.1, zoom);
      view.px = -((minX + maxX) / 2) * view.zoom;
      view.py = -((minY + maxY) / 2) * view.zoom;
      canvas.dataset.fit = `${minX.toFixed(0)},${minY.toFixed(0)},${maxX.toFixed(0)},${maxY.toFixed(0)}`;
      needsDraw = true;
    };

    /** 大图不硬塞进一屏：按舞台尺寸以接近 90% 的缩放落在图的包围盒中心，看细节自己放大 */
    const focusView = () => {
      if (sim.length === 0) return;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const node of sim) {
        minX = Math.min(minX, node.x - node.r);
        minY = Math.min(minY, node.y - node.r);
        maxX = Math.max(maxX, node.x + node.r);
        maxY = Math.max(maxY, node.y + node.r);
      }
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;
      const focusZoom = Math.max(0.3, Math.min(1.1, 0.9 * Math.min(width / 1160, height / 700)));
      view.zoom = focusZoom;
      view.px = -centerX * view.zoom;
      view.py = -centerY * view.zoom;
      needsDraw = true;
    };

    /**
     * 一步力导向。所有力都乘 alpha（d3-force 的做法）：温度降下来，布局就冻住，
     * 不会因为斥力持续注入能量而「炸开」——节点一多，这一点比力的大小更重要。
     */
    const step = () => {
      const heat = Math.max(alpha, 0.02);
      const aspect = width / Math.max(1, height);
      const yFactor = Math.min(1.6, Math.max(0.32, 0.875 / Math.max(0.5, aspect)));

      for (const node of sim) {
        node.vx -= (node.x / spread) * 0.0018 * heat;
        node.vy -= (node.y / spread) * 0.003 * heat;
      }

      for (let i = 0; i < sim.length; i += 1) {
        const a = sim[i]!;
        for (let j = i + 1; j < sim.length; j += 1) {
          const b = sim[j]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distanceSq = dx * dx + dy * dy + 0.01;
          if (distanceSq > 200_000) continue;
          const distance = Math.sqrt(distanceSq);
          const force = Math.min(((6000 * spread * spread) / distanceSq) * heat, 3 * spread * heat);
          // 纵向斥力按画布比例调整：横向画布让图横向铺开，竖屏让图纵向铺开
          const fx = (dx / distance) * force;
          const fy = (dy / distance) * force * yFactor;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      for (const edge of edges) {
        const dx = edge.b.x - edge.a.x;
        const dy = edge.b.y - edge.a.y;
        const distance = Math.hypot(dx, dy) || 0.01;
        const pull = (distance - edge.rest) * 0.02 * heat;
        const fx = (dx / distance) * pull;
        const fy = (dy / distance) * pull;
        edge.a.vx += fx;
        edge.a.vy += fy;
        edge.b.vx -= fx;
        edge.b.vy -= fy;
      }

      // 拖住的节点钉在指针上，不被弹簧和斥力拽走
      if (drag) {
        drag.node.x = drag.tx;
        drag.node.y = drag.ty;
        drag.node.vx = 0;
        drag.node.vy = 0;
      }

      const maxSpeed = 14;
      for (const node of sim) {
        node.vx *= 0.72;
        node.vy *= 0.72;
        const speed = Math.hypot(node.vx, node.vy);
        if (speed > maxSpeed) {
          node.vx = (node.vx / speed) * maxSpeed;
          node.vy = (node.vy / speed) * maxSpeed;
        }
        node.x += node.vx;
        node.y += node.vy;
      }

      alpha += (0 - alpha) * 0.025;
    };

    const draw = (now: number) => {
      const appear = reduceMotion ? 1 : Math.min(1, (now - started) / 800);
      const ease = 1 - (1 - appear) ** 3;
      const pulse = 1 + Math.sin(now / 380) * 0.14;

      const related = new Set<string>();
      if (hover) {
        related.add(hover.id);
        for (const edge of edges) {
          if (edge.a === hover) related.add(edge.b.id);
          if (edge.b === hover) related.add(edge.a.id);
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2 + view.px, height / 2 + view.py);
      ctx.scale(view.zoom, view.zoom);

      // 供测试与调试读取屏幕坐标；节点多时每帧序列化太贵，限流到 500ms 一次
      // 缩放决定细节层级：默认只画有分量的节点，放大之后才把「只被用过一次」的叶子标签放出来
      const detail = variant === 'mini' || view.zoom >= 1.15;
      const isVisible = (node: SimNode) =>
        node.core || node.kind === 'post' || detail || (node.degree ?? 0) >= 2;
      let drawn = 0;
      for (const node of sim) if (isVisible(node)) drawn += 1;

      const writeDataset = now - lastDataset > 500;
      if (writeDataset) {
        lastDataset = now;
        canvas.dataset.zoom = view.zoom.toFixed(2);
        canvas.dataset.drawn = String(drawn);
        canvas.dataset.nodes = JSON.stringify(
          sim.map((node) => ({
            id: node.id,
            x: Math.round(width / 2 + view.px + node.x * view.zoom),
            y: Math.round(height / 2 + view.py + node.y * view.zoom),
          })),
        );
      }

      // 节点很多、又缩得很远时，普通连线会糊成一片：只留悬停相关的那几条
      const dense = sim.length > 140;
      const sparseEdges = dense && view.zoom < 0.4;
      for (const edge of edges) {
        const lit = hover !== null && (edge.a === hover || edge.b === hover);
        if (!lit && !(isVisible(edge.a) && isVisible(edge.b))) continue;
        if (sparseEdges && !lit) continue;
        const dim = hover !== null && !lit;
        // 静息态的线要能看见：颜色本身带足不透明度，再乘一层透明度
        ctx.strokeStyle = lit ? color.accent : color.edge;
        // 连线粗细跟着权重走：连到中心节点、或两端都不止一条线的更粗更实
        ctx.globalAlpha = dim ? 0.12 : lit ? 1 : 0.8;
        ctx.lineWidth = (lit ? 1.7 : 0.8 + edge.w * 0.25) / view.zoom;
        ctx.beginPath();
        ctx.moveTo(edge.a.x, edge.a.y);
        ctx.lineTo(edge.b.x, edge.b.y);
        ctx.stroke();
      }

      const labelBoxes: Array<{ x: number; y: number; w: number; h: number }> = [];

      for (const node of sim) {
        if (!isVisible(node) && node !== hover) continue;
        const isHover = node === hover;
        const isRelated = related.has(node.id);
        const dim = hover !== null && !isRelated;
        // 半径不能是 0 或负数（canvas 会抛 IndexSizeError，整个重绘就断了）
        // 缩远之后，圆点至少保持 ~2.6px 的屏幕尺寸，否则整张图只剩雾
        const visualRadius = Math.max(node.r, 2.6 / view.zoom);
        const radius = Math.max(1.2, visualRadius * (isHover ? pulse : 1) * (0.6 + 0.4 * ease));

        ctx.globalAlpha = dim ? 0.18 : ease;

        // Obsidian 那种轻微发光：暗色下尤其明显，亮色下只是让点更实。
        // 节点一多就只给悬停节点发光，逐点 shadowBlur 是这里最贵的一笔。
        ctx.shadowColor = isHover || node.core ? color.accent : color.ink;
        ctx.shadowBlur = dense && !isHover && !node.core ? 0 : node.kind === 'post' ? 14 : 0;

        if (node.core) {
          ctx.fillStyle = color.panel;
          ctx.strokeStyle = isHover || isRelated ? color.accent : color.ink;
          ctx.lineWidth = 1.6 / view.zoom;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (node.kind === 'post') {
          ctx.fillStyle = isHover || node.core ? color.accent : color.ink;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = color.panel;
          ctx.strokeStyle = isHover ? color.accent : color.muted;
          ctx.lineWidth = 1.2 / view.zoom;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.shadowBlur = 0;

        if (node.core) {
          ctx.strokeStyle = color.accent;
          ctx.globalAlpha = 0.75;
          ctx.lineWidth = 1.2 / view.zoom;
          ctx.setLineDash([3 / view.zoom, 4 / view.zoom]);
          ctx.beginPath();
          ctx.arc(node.x, node.y, Math.max(1.5, radius + 7 / view.zoom), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (isHover) {
          ctx.strokeStyle = color.accent;
          ctx.globalAlpha = 0.5;
          ctx.lineWidth = 1 / view.zoom;
          ctx.beginPath();
          ctx.arc(node.x, node.y, Math.max(1.5, radius + 6 / view.zoom), 0, Math.PI * 2);
          ctx.stroke();
        }

        // 标签字号随连接数变化；小尺寸下只标出关键节点，避免糊成一团
        const degree = node.degree ?? 0;
        // 大图只标「值得标」的节点：悬停相关、分类、核心，以及连接最多的少数节点。
        // 图缩得越远，门槛越高——跟 Obsidian 一样，先看结构再看名字。
        // 放大才显示细节标签：缩得远时只留最重的那些，避免糊成一片
        const labelThreshold = view.zoom >= 1.3 ? 3 : view.zoom >= 0.9 ? 8 : 16;
        const showLabel =
          node.core ||
          isHover ||
          isRelated ||
          prominent.has(node.id) ||
          degree >= labelThreshold;
        if (!showLabel) continue;
        if (labelBoxes.length >= 160) continue;
        const size = 10.5 + Math.min(degree, 6) * 0.35;
        ctx.globalAlpha = dim ? 0.12 : ease;
        ctx.fillStyle = node.core ? color.ink : color.body;
        ctx.font = `${node.core ? 600 : 500} ${size}px ${mono}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        // 缩略图里长标题会顶出画布，截断并用省略号收尾
        const label =
          variant === 'mini' && node.kind === 'post' && node.label.length > 12
            ? `${node.label.slice(0, 11)}…`
            : node.label;
        const textWidth = ctx.measureText(label).width;
        const labelY = node.y + radius + 6 / view.zoom;
        // 贴着画布边缘的节点，把标签往内推一点，避免被裁掉
        const screenHalf = (textWidth * view.zoom) / 2;
        const screenCenter = width / 2 + view.px + node.x * view.zoom;
        const screenY = height / 2 + view.py + labelY * view.zoom;
        let shift = 0;
        if (screenCenter - screenHalf < 4) shift = (4 - (screenCenter - screenHalf)) / view.zoom;
        else if (screenCenter + screenHalf > width - 4)
          shift = -((screenCenter + screenHalf) - (width - 4)) / view.zoom;
        const anchorX = node.x + shift;
        labelBoxes.push({
          x: width / 2 + view.px + anchorX * view.zoom - (textWidth * view.zoom) / 2,
          y: screenY,
          w: textWidth * view.zoom,
          h: size * 1.15 * view.zoom,
        });
        ctx.fillText(label, anchorX, labelY);
      }

      ctx.restore();
      ctx.globalAlpha = 1;
      if (writeDataset) canvas.dataset.labels = JSON.stringify(labelBoxes);
    };

    const loop = (now: number) => {
      frame = window.requestAnimationFrame(loop);

      const active = drag !== null || pan !== null;
      if (alpha > 0.008 || active) {
        // 开局多跑几步，让七八百个节点在 1–2 秒内摊开，而不是慢慢爬
        const iterations = active ? 1 : alpha > 0.3 ? 3 : alpha > 0.06 ? 2 : 1;
        for (let index = 0; index < iterations; index += 1) step();
        needsDraw = true;
      } else if (!userAdjusted && !settled) {
        // 温度降到位、用户又没动过视野：这时候再对准整张图才准
        settled = true;
        if (!fullscreenLayout && !inFullscreen() && performance.now() >= suppressFitUntil) {
          fitView();
        }
      }
      // 悬停时圆环在呼吸，需要持续重绘（尊重「减少动态效果」）
      if (hover && !reduceMotion) needsDraw = true;
      if (needsDraw) {
        needsDraw = false;
        draw(now);
      }
    };

    const localPoint = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };

    const onPointerDown = (event: PointerEvent) => {
      const point = localPoint(event);
      moved = false;
      const node = hitTest(point.x, point.y);
      canvas.setPointerCapture(event.pointerId);
      if (node) {
        const world = toWorld(point.x, point.y);
        drag = { node, dx: node.x - world.x, dy: node.y - world.y, tx: node.x, ty: node.y };
        hover = node;
      } else {
        pan = { x: point.x, y: point.y, px: view.px, py: view.py };
      }
      needsDraw = true;
    };

    const onPointerMove = (event: PointerEvent) => {
      const point = localPoint(event);
      if (drag) {
        moved = true;
        userAdjusted = true;
        const world = toWorld(point.x, point.y);
        drag.tx = world.x + drag.dx;
        drag.ty = world.y + drag.dy;
        drag.node.x = drag.tx;
        drag.node.y = drag.ty;
        drag.node.vx = 0;
        drag.node.vy = 0;
        alpha = Math.max(alpha, 0.4);
        needsDraw = true;
        return;
      }
      if (pan) {
        moved = true;
        userAdjusted = true;
        view.px = pan.px + (point.x - pan.x);
        view.py = pan.py + (point.y - pan.y);
        needsDraw = true;
        return;
      }

      const node = hitTest(point.x, point.y);
      if (node !== hover) {
        hover = node;
        setHovered(node ? { id: node.id, kind: node.kind, label: node.label, href: node.href, weight: node.weight } : null);
        needsDraw = true;
      }
      canvas.style.cursor = node ? 'pointer' : 'grab';
    };

    const onPointerUp = (event: PointerEvent) => {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if (drag) {
        alpha = Math.max(alpha, 0.35);
        drag = null;
      }
      pan = null;
      needsDraw = true;
    };

    const onClick = (event: MouseEvent) => {
      if (moved) {
        moved = false;
        return;
      }
      const point = localPoint(event as unknown as PointerEvent);
      const node = hitTest(point.x, point.y);
      if (node?.href) navigate(node.href);
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      userAdjusted = true;
      const point = localPoint(event as unknown as PointerEvent);
      const before = toWorld(point.x, point.y);
      const factor = Math.exp(-event.deltaY * 0.0015);
      view.zoom = Math.min(2.4, Math.max(0.12, view.zoom * factor));
      const after = toWorld(point.x, point.y);
      view.px += (after.x - before.x) * view.zoom;
      view.py += (after.y - before.y) * view.zoom;
      needsDraw = true;
    };

    const reset = () => {
      for (let index = 0; index < sim.length; index += 1) {
        const node = sim[index]!;
        const angle = index * GOLDEN + Math.random() * 0.8;
        const radius = 70 + Math.random() * 90 + Math.sqrt(index + 1) * 22;
        node.x = Math.cos(angle) * radius;
        node.y = Math.sin(angle) * radius;
        node.vx = 0;
        node.vy = 0;
      }
      alpha = 1;
      userAdjusted = false;
      settled = false;
      needsDraw = true;
      fitTimer = window.setTimeout(() => {
        if (sim.length > 180 && variant !== 'mini') focusView();
        else fitView();
      }, 900);
    };
    resetRef.current = reset;

    const inFullscreen = () =>
      document.fullscreenElement === wrap ||
      wrap.classList.contains('is-fullscreen') ||
      wrap.classList.contains('is-fullscreen-fallback');

    const suppressAutoFit = (ms: number) => {
      window.clearTimeout(fitTimer);
      fitTimer = 0;
      suppressFitUntil = performance.now() + ms;
    };

    const prepareFullscreen = () => {
      if (fullscreenLayout || inFullscreen()) return;
      suppressAutoFit(600);
      fullscreenSaved = {
        view: { zoom: view.zoom, px: view.px, py: view.py },
        width,
        height,
      };
    };

    const enterFullscreenLayout = () => {
      if (fullscreenLayout) return;
      fullscreenLayout = true;
      suppressAutoFit(600);
      if (!fullscreenSaved) return;
      const scale = Math.min(
        width / Math.max(1, fullscreenSaved.width),
        height / Math.max(1, fullscreenSaved.height),
      );
      // 全屏里只把视口比例缩放系数限制在 1~2.2 倍，保留用户原有缩放；结果再套全局缩放范围
      const ratio = Math.max(1, Math.min(2.2, scale));
      view.zoom = Math.max(0.12, Math.min(2.4, fullscreenSaved.view.zoom * ratio));
      view.px = fullscreenSaved.view.px;
      view.py = fullscreenSaved.view.py;
      needsDraw = true;
    };

    const exitFullscreenLayout = () => {
      if (!fullscreenLayout) return;
      fullscreenLayout = false;
      suppressAutoFit(250);
      lastRestoredSize = { width, height };
      if (!fullscreenSaved) return;
      view.zoom = fullscreenSaved.view.zoom;
      view.px = fullscreenSaved.view.px;
      view.py = fullscreenSaved.view.py;
      fullscreenSaved = null;
      needsDraw = true;
    };

    const syncFullscreen = () => {
      resize();
      const nowFullscreen = inFullscreen();
      if (nowFullscreen && !fullscreenLayout) enterFullscreenLayout();
      else if (!nowFullscreen && fullscreenLayout) exitFullscreenLayout();
    };

    const fullscreenApi = { prepare: prepareFullscreen, sync: syncFullscreen };
    fullscreenApiRef.current = fullscreenApi;

    const observer = new ResizeObserver(() => {
      resize();
      const nowFullscreen = inFullscreen();
      if (nowFullscreen) {
        if (!fullscreenLayout) enterFullscreenLayout();
        return;
      }
      if (fullscreenLayout) {
        exitFullscreenLayout();
        return;
      }
      if (performance.now() < suppressFitUntil) {
        if (
          lastRestoredSize &&
          width === lastRestoredSize.width &&
          height === lastRestoredSize.height
        ) {
          return;
        }
        if (userAdjusted || (sim.length > 180 && variant !== 'mini')) return;
        // 过渡窗口内如果确实发生了普通 resize，等窗口结束后补一次取景
        window.clearTimeout(fitTimer);
        fitTimer = window.setTimeout(
          () => {
            if (
              !inFullscreen() &&
              !fullscreenLayout &&
              !userAdjusted &&
              !(sim.length > 180 && variant !== 'mini')
            ) {
              fitView();
            }
          },
          Math.max(0, suppressFitUntil - performance.now()) + 20,
        );
        return;
      }
      // 大图不自动重新取景：窗口一变化就把整张图硬塞回一屏，密度会瞬间变糊
      if (userAdjusted || (sim.length > 180 && variant !== 'mini')) return;
      window.clearTimeout(fitTimer);
      fitTimer = window.setTimeout(() => {
        if (!userAdjusted) fitView();
      }, 160);
    });
    observer.observe(wrap);

    const themeObserver = new MutationObserver(() => {
      color = palette();
      needsDraw = true;
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const onPointerLeave = () => {
      hover = null;
      setHovered(null);
      needsDraw = true;
    };

    if (interactive) {
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('click', onClick);
      canvas.addEventListener('wheel', onWheel, { passive: false });
    }

    resize();

    // 先把力导向空跑一段，再取景：首帧就是稳定布局，不会乱跳
    for (let i = 0; i < 320; i += 1) step();
    alpha = 0.25;
    if (sim.length > 180 && variant !== 'mini') focusView();
    else fitView();
    settled = true;

    started = performance.now();
    frame = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(fitTimer);
      observer.disconnect();
      themeObserver.disconnect();
      if (fullscreenApiRef.current === fullscreenApi) fullscreenApiRef.current = null;
      if (interactive) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('click', onClick);
        canvas.removeEventListener('wheel', onWheel);
      }
    };
  }, [nodes, links, navigate, interactive]);

  const enterFullscreen = () => {
    const stage = wrapRef.current;
    if (!stage || !allowFullscreen || fullscreenModeRef.current) return;
    fullscreenApiRef.current?.prepare();
    const token = ++requestTokenRef.current;
    const enterFallback = () => {
      if (requestTokenRef.current !== token || fullscreenModeRef.current) return;
      fullscreenModeRef.current = 'fallback';
      setFullscreenMode('fallback');
    };
    const canNative =
      typeof stage.requestFullscreen === 'function' && document.fullscreenEnabled !== false;
    if (!canNative) {
      enterFallback();
      return;
    }
    try {
      const result = stage.requestFullscreen();
      if (result && typeof result.then === 'function') {
        result.then(
          () => {
            if (requestTokenRef.current !== token || fullscreenModeRef.current) return;
            fullscreenModeRef.current = 'native';
            setFullscreenMode('native');
          },
          () => enterFallback(),
        );
      }
    } catch {
      enterFallback();
    }
  };

  const exitFullscreen = () => {
    const mode = fullscreenModeRef.current;
    if (!mode) return;
    requestTokenRef.current += 1;
    if (mode === 'native') {
      const stage = wrapRef.current;
      if (
        stage &&
        document.fullscreenElement === stage &&
        typeof document.exitFullscreen === 'function'
      ) {
        try {
          const result = document.exitFullscreen();
          if (result && typeof result.then === 'function') {
            result.then(
              () => {
                if (fullscreenModeRef.current === 'native' && document.fullscreenElement !== stage) {
                  fullscreenModeRef.current = null;
                  setFullscreenMode(null);
                }
              },
              () => {},
            );
          } else {
            fullscreenModeRef.current = null;
            setFullscreenMode(null);
          }
        } catch {
          fullscreenModeRef.current = null;
          setFullscreenMode(null);
        }
        return;
      }
    }
    fullscreenModeRef.current = null;
    setFullscreenMode(null);
  };

  // 原生全屏：由 fullscreenchange 同步 React 状态（包括用户按 Esc 退出）
  useEffect(() => {
    if (!allowFullscreen) return;
    const stage = wrapRef.current;
    if (!stage) return;
    const onChange = () => {
      if (document.fullscreenElement === stage) {
        if (fullscreenModeRef.current !== 'native') {
          fullscreenModeRef.current = 'native';
          setFullscreenMode('native');
        }
      } else if (fullscreenModeRef.current === 'native') {
        requestTokenRef.current += 1;
        fullscreenModeRef.current = null;
        setFullscreenMode(null);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      requestTokenRef.current += 1;
      if (document.fullscreenElement === stage && typeof document.exitFullscreen === 'function') {
        try {
          const result = document.exitFullscreen();
          if (result && typeof result.catch === 'function') result.catch(() => {});
        } catch {
          // 卸载时退出失败无需处理
        }
      }
    };
  }, [allowFullscreen]);

  // 降级全屏：锁 body 滚动，Esc 退出
  useEffect(() => {
    if (fullscreenMode !== 'fallback') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      exitFullscreen();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [fullscreenMode]);

  // 状态与 DOM 同步后立即量尺寸，避免只依赖 ResizeObserver 的时序
  useEffect(() => {
    fullscreenApiRef.current?.sync();
  }, [fullscreenMode]);

  const stageClass = [
    'graph-stage',
    `graph-stage-${variant}`,
    fullscreenMode ? 'is-fullscreen' : '',
    fullscreenMode === 'fallback' ? 'is-fullscreen-fallback' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={stageClass}
      ref={wrapRef}
      style={height ? { height } : undefined}
    >
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
      {interactive ? (
        <div className="graph-tools">
          {fullscreenMode ? (
            allowFullscreen ? (
              <button
                type="button"
                className="graph-fullscreen-exit"
                onClick={exitFullscreen}
                aria-label={exitFullscreenLabel}
                title={exitFullscreenLabel}
              >
                ×
              </button>
            ) : null
          ) : (
            <>
              <button type="button" className="graph-reset" onClick={() => resetRef.current()}>
                {resetLabel}
              </button>
              {allowFullscreen ? (
                <button
                  type="button"
                  className="graph-fullscreen-toggle"
                  onClick={enterFullscreen}
                  aria-label={fullscreenLabel}
                  title={fullscreenLabel}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
                  </svg>
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      {interactive ? (
        <p className="graph-caption" aria-live="polite">
          {hovered ? (
            <>
              <span className="graph-caption-kind">{kindLabels[hovered.kind]}</span>
              <span>{hovered.label}</span>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
