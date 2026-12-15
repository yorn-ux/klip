'use client';

import { useEffect, useRef } from 'react';

/**
 * The moving background: a network of people, and money travelling in from a buyer,
 * waiting behind a lock, then going out to a seller.
 */
export default function Scene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let dots: { x: number; y: number; dx: number; dy: number }[] = [];

    const RED = '224,22,43';
    const WHITE = '255,255,255';

    const line = (ax: number, ay: number, bx: number, by: number, colour: string) => {
      ctx.strokeStyle = colour;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    };

    const person = (x: number, y: number) => {
      ctx.strokeStyle = `rgba(${WHITE},0.35)`;
      ctx.beginPath();
      ctx.arc(x, y - 7, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y + 13, 12, Math.PI, 0);
      ctx.stroke();
    };

    const lock = (x: number, y: number, holding: boolean, t: number) => {
      const colour = holding ? `rgba(${RED},0.95)` : `rgba(${WHITE},0.35)`;
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 13, y - 5, 26, 21);
      ctx.beginPath();
      ctx.arc(x, y - 5, 8, Math.PI, 0);
      ctx.stroke();
      // Turning guard rings
      for (let ring = 0; ring < 2; ring++) {
        const start = t * (ring ? -0.7 : 1) + ring * 2;
        ctx.beginPath();
        ctx.arc(x, y + 3, 32 + ring * 11, start, start + Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    };

    // One deal: buyer -> lock (wait) -> seller
    const deal = (y: number, offset: number, t: number, reach: number) => {
      const middle = width * reach;
      const left = Math.max(30, middle - 260);
      const right = Math.min(width - 30, middle + 260);
      const p = ((t / 7 + offset) % 1 + 1) % 1;
      const holding = p > 0.35 && p < 0.65;

      ctx.setLineDash([3, 7]);
      line(left + 20, y, middle - 48, y, `rgba(${WHITE},0.18)`);
      line(middle + 48, y, right - 20, y, `rgba(${WHITE},0.18)`);
      ctx.setLineDash([]);
      person(left, y);
      person(right, y);
      lock(middle, y, holding, t);

      if (holding) return;
      const going = p <= 0.35;
      const x = going
        ? left + (middle - left) * (p / 0.35)
        : middle + (right - middle) * ((p - 0.65) / 0.35);
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = `rgba(${RED},${0.9 - i * 0.09})`;
        ctx.beginPath();
        ctx.arc(x - i * 6, y, 5 - i * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const draw = (time: number) => {
      const t = time / 1000;
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;

      for (const dot of dots) {
        if (!still) {
          dot.x = (dot.x + dot.dx + width) % width;
          dot.y = (dot.y + dot.dy + height) % height;
        }
        ctx.fillStyle = `rgba(${RED},0.55)`;
        ctx.fillRect(dot.x, dot.y, 2, 2);
      }
      for (let i = 0; i < dots.length; i++) {
        for (let j = i + 1; j < dots.length; j++) {
          const gap = Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y);
          if (gap < 130) {
            line(dots[i].x, dots[i].y, dots[j].x, dots[j].y, `rgba(${RED},${(1 - gap / 130) * 0.28})`);
          }
        }
      }

      // Deals run along the top and bottom so the text stays readable. Short areas get the network only.
      if (height >= 420) {
        deal(56, 0.1, t, 0.72);
        deal(height - 56, 0.6, t, 0.3);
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
      const count = Math.min(70, Math.floor((width * height) / 14000));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        dx: (Math.random() - 0.5) * 0.35,
        dy: (Math.random() - 0.5) * 0.35,
      }));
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
