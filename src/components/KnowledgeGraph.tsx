import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export type GraphNode = {
  id: string;
  kind: 'post' | 'category' | 'tag';
  label: string;
  href?: string;
  /** 手记用它放大圆点（按阅读时长），分类与标签固定 */
  weight: number;
};

export type GraphLink = { source: string; target: string };

type Props = {
  nodes: GraphNode[];
  links: GraphLink[];
  resetLabel: string;
  ariaLabel: string;
  kindLabels: Record<GraphNode['kind'], string>;
};

type SimNode = GraphNode & {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
};

type Edge = { a: SimNode; b: SimNode; rest: number };

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function radiusOf(node: GraphNode): number {
  if (node.kind === 'category') return 9;
  if (node.kind === 'post') return 4 + Math.min(node.weight, 12) * 0.45;
  return 3.4;
}

/**
 * Obsidian 风格的知识图谱。
 *
 * 纯 canvas + 手写力导向：斥力把节点推开，边当弹簧拉回来，中间再加一点向心力。
 * 交互：拖节点、拖背景平移、滚轮缩放、双击重排；悬停高亮相邻节点并让链路发亮。
 */
export default function KnowledgeGraph({ nodes, links, resetLabel, ariaLabel, kindLabels }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const navigate = useNavigate();
  const [hovered, setHovered] = useState<GraphNode | null>(null);
  const resetRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

    // ---------- 数据 ----------
    const sim: SimNode[] = nodes.map((node, index) => {
      const angle = index * GOLDEN;
      const radius = 70 + Math.sqrt(index + 1) * 34;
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
    const edges: Edge[] = links
      .map((link) => {
        const a = byId.get(link.source);
        const b = byId.get(link.target);
        if (!a || !b) return null;
        return { a, b, rest: a.kind === 'category' || b.kind === 'category' ? 92 : 58 };
      })
      .filter((edge): edge is Edge => edge !== null);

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
    let last = performance.now();
    let needsDraw = true;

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
        panel: read('--panel'),
      };
    };
    let color = palette();

    const resize = () => {
      const box = wrap.getBoundingClientRect();
      width = Math.max(1, Math.round(box.width));
      height = Math.max(1, Math.round(box.height));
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
      view.zoom = Math.max(0.5, zoom);
      view.px = -((minX + maxX) / 2) * view.zoom;
      view.py = -((minY + maxY) / 2) * view.zoom;
      canvas.dataset.fit = `${minX.toFixed(0)},${minY.toFixed(0)},${maxX.toFixed(0)},${maxY.toFixed(0)}`;
      needsDraw = true;
    };

    const step = (dt: number) => {
      const cooling = reduceMotion ? 0.6 : 0.985;
      const aspect = width / Math.max(1, height);
      const yFactor = Math.min(1.6, Math.max(0.32, 0.875 / Math.max(0.5, aspect)));
      for (const node of sim) {
        node.vx -= node.x * 0.0022;
        node.vy -= node.y * 0.0036;
      }

      for (let i = 0; i < sim.length; i += 1) {
        const a = sim[i]!;
        for (let j = i + 1; j < sim.length; j += 1) {
          const b = sim[j]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distanceSq = dx * dx + dy * dy + 0.01;
          if (distanceSq > 90_000) continue;
          const distance = Math.sqrt(distanceSq);
          const force = Math.min(2400 / distanceSq, 3.2);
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
        const pull = (distance - edge.rest) * 0.012;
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

      for (const node of sim) {
        node.vx *= 0.86;
        node.vy *= 0.86;
        node.x += node.vx * dt * 0.06;
        node.y += node.vy * dt * 0.06;
      }

      alpha *= cooling;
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

      // 供测试与调试读取屏幕坐标（节点很少，开销可忽略）
      canvas.dataset.nodes = JSON.stringify(
        sim.map((node) => ({
          id: node.id,
          x: Math.round(width / 2 + view.px + node.x * view.zoom),
          y: Math.round(height / 2 + view.py + node.y * view.zoom),
        })),
      );

      for (const edge of edges) {
        const lit = hover !== null && (edge.a === hover || edge.b === hover);
        const dim = hover !== null && !lit;
        ctx.strokeStyle = lit ? color.accent : color.hairline;
        ctx.globalAlpha = dim ? 0.12 : lit ? 0.85 : 0.55;
        ctx.lineWidth = (lit ? 1.4 : 1) / view.zoom;
        ctx.beginPath();
        ctx.moveTo(edge.a.x, edge.a.y);
        ctx.lineTo(edge.b.x, edge.b.y);
        ctx.stroke();
      }

      for (const node of sim) {
        const isHover = node === hover;
        const isRelated = related.has(node.id);
        const dim = hover !== null && !isRelated;
        const radius = node.r * (isHover ? pulse : 1) * (0.6 + 0.4 * ease);

        ctx.globalAlpha = dim ? 0.18 : ease;

        if (node.kind === 'category') {
          ctx.fillStyle = color.panel;
          ctx.strokeStyle = isHover || isRelated ? color.accent : color.ink;
          ctx.lineWidth = 1.6 / view.zoom;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (node.kind === 'post') {
          ctx.fillStyle = isHover ? color.accent : color.ink;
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

        if (isHover) {
          ctx.strokeStyle = color.accent;
          ctx.globalAlpha = 0.5;
          ctx.lineWidth = 1 / view.zoom;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius + 6 / view.zoom, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.globalAlpha = dim ? 0.12 : ease;
        ctx.fillStyle = node.kind === 'category' ? color.ink : color.body;
        ctx.font = `500 ${node.kind === 'category' ? 11.5 : 11}px ${mono}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(node.label, node.x, node.y + radius + 6 / view.zoom);
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      frame = window.requestAnimationFrame(loop);
      const dt = Math.min(48, now - last);
      last = now;

      const active = drag !== null || pan !== null;
      if (alpha > 0.008 || active) {
        step(dt);
        needsDraw = true;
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
      view.zoom = Math.min(2.4, Math.max(0.4, view.zoom * factor));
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
      needsDraw = true;
      fitTimer = window.setTimeout(() => {
        fitView();
      }, 900);
    };
    resetRef.current = reset;

    const observer = new ResizeObserver(() => {
      resize();
      if (userAdjusted) return;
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

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    resize();

    // 先把力导向空跑一段，再按内容范围取景：首帧就是稳定布局，不会乱跳
    for (let i = 0; i < 240; i += 1) step(16);
    alpha = 0.3;
    fitView();

    started = performance.now();
    last = started;
    frame = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(fitTimer);
      observer.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [nodes, links, navigate]);

  return (
    <div className="graph-stage" ref={wrapRef}>
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
      <button type="button" className="graph-reset" onClick={() => resetRef.current()}>
        {resetLabel}
      </button>
      <p className="graph-caption" aria-live="polite">
        {hovered ? (
          <>
            <span className="graph-caption-kind">{kindLabels[hovered.kind]}</span>
            <span>{hovered.label}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}
