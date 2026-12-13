import { useEffect, useRef } from 'react';

const GAP = 26;
const RADIUS = 1.1;
const REACH = 150;

/** 全屏点阵背景：针尖大小的点，鼠标靠近时被轻轻推开。 */
export default function DotGrid() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let px = -9999;
    let py = -9999;
    let inside = false;
    let energy = 0;
    let raf = 0;

    const readColor = () =>
      getComputedStyle(document.documentElement).getPropertyValue('--dot').trim() ||
      'rgba(0, 0, 0, 0.3)';

    const paint = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = readColor();
      const startX = Math.round(GAP / 2);
      const startY = Math.round(GAP / 2);

      for (let y = startY; y < height + GAP; y += GAP) {
        for (let x = startX; x < width + GAP; x += GAP) {
          let ox = 0;
          let oy = 0;
          let r = RADIUS;

          if (energy > 0.01) {
            const dx = x - px;
            const dy = y - py;
            const dist = Math.hypot(dx, dy);
            if (dist < REACH) {
              const falloff = 1 - dist / REACH;
              const push = falloff * falloff * 9 * energy;
              const len = dist || 1;
              ox = (dx / len) * push;
              oy = (dy / len) * push;
              r = RADIUS + falloff * 1.5 * energy;
            }
          }

          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const frame = () => {
      energy += ((inside ? 1 : 0) - energy) * 0.12;
      paint();
      if (inside || energy > 0.01) {
        raf = requestAnimationFrame(frame);
      } else {
        raf = 0;
        energy = 0;
      }
    };

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint();
    };

    const onMove = (event: PointerEvent) => {
      px = event.clientX;
      py = event.clientY;
      inside = true;
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onLeave = () => {
      inside = false;
    };

    resize();
    window.addEventListener('resize', resize);

    const observer = new MutationObserver(paint);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    if (!reduced) {
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerleave', onLeave);
      window.addEventListener('blur', onLeave);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      observer.disconnect();
    };
  }, []);

  return <canvas className="dots" ref={ref} aria-hidden="true" />;
}
