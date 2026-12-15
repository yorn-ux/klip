'use client';

import { useEffect, useRef } from 'react';

/** Slowly moving banknote-style line work behind dark sections. */
export default function Guilloche() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let frame = 0;

    const draw = (time: number) => {
      const t = time / 4000;
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      for (let band = 0; band < 2; band++) {
        const middle = height * (band ? 0.78 : 0.3);
        for (let i = 0; i < 18; i++) {
          ctx.beginPath();
          for (let x = 0; x <= width + 8; x += 8) {
            const swell = Math.sin(x / 260 + t * (band ? -0.6 : 0.8) + i * 0.09);
            const ripple = Math.sin(x / 90 - t + i * 0.35);
            const y = middle + swell * 70 + ripple * (10 + i * 2.2) + (i - 9) * 3;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = band ? 'rgba(242,179,61,0.13)' : 'rgba(120,220,185,0.15)';
          ctx.stroke();
        }
      }
      if (!still) frame = requestAnimationFrame(draw);
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (still) draw(0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (!still) frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
