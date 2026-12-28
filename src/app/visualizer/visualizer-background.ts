import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { Visualizer } from './visualizer.service';

interface Burger {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  spin: number;
  hue: number;
}

const FRAME_MS = 1000 / 30;
const SCALE = 0.5; // draw at half resolution; the browser scales it up smoothly

/** Draws a little burger centred on (0, 0), `s` pixels wide. */
export function drawBurger(
  ctx: CanvasRenderingContext2D,
  s: number,
  hue: number,
  alpha: number,
): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = `hsl(${hue} 85% 62%)`;
  ctx.beginPath(); // top bun
  ctx.ellipse(0, -s * 0.12, s * 0.5, s * 0.3, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = `hsl(${(hue + 90) % 360} 80% 55%)`; // lettuce
  ctx.fillRect(-s * 0.52, -s * 0.1, s * 1.04, s * 0.08);
  ctx.fillStyle = `hsl(${(hue + 20) % 360} 70% 32%)`; // patty
  ctx.fillRect(-s * 0.48, -s * 0.02, s * 0.96, s * 0.16);
  ctx.fillStyle = `hsl(${hue} 85% 62%)`; // bottom bun
  ctx.beginPath();
  ctx.roundRect(-s * 0.46, s * 0.15, s * 0.92, s * 0.16, s * 0.08);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/**
 * The background visualiser: glowing waves and burgers drifting in a slow spiral,
 * in the spirit of Winamp's and the original Xbox's music visualisers. It moves
 * by itself and pulses with the sound of videos played from this server.
 * Reduced motion: one still frame. Hidden tab: paused.
 */
@Component({
  selector: 'app-visualizer-background',
  template: '<canvas #canvas aria-hidden="true"></canvas>',
  styleUrl: './visualizer-background.sass',
})
export class VisualizerBackground {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly audio = inject(Visualizer);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const stop = this.start();
      destroyRef.onDestroy(stop);
    });
  }

  private start(): () => void {
    const canvas = this.canvas().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => undefined;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.width = Math.max(1, Math.round(innerWidth * SCALE));
      h = canvas.height = Math.max(1, Math.round(innerHeight * SCALE));
    };
    resize();
    addEventListener('resize', resize);

    const burgers: Burger[] = Array.from({ length: 14 }, (_, i) => ({
      angle: (i / 14) * Math.PI * 2,
      radius: 0.15 + Math.random() * 0.85,
      speed: 0.0008 + Math.random() * 0.0016,
      size: 10 + Math.random() * 14,
      spin: Math.random() * Math.PI * 2,
      hue: [35, 45, 90, 190][i % 4] ?? 40,
    }));
    const rings: { r: number; life: number }[] = [];
    let energy = 0.2;
    let lastBass = 0;
    let t = 0;

    const frame = (dt: number) => {
      t += dt;
      const s = this.audio.sample();
      // Idle "breathing" when nothing local is playing; the real sound when it is.
      const bass = s ? s.bass : 0.25 + 0.15 * Math.sin(t / 1300);
      const mid = s ? s.mid : 0.2 + 0.1 * Math.sin(t / 900 + 1);
      const treble = s ? s.treble : 0.15;
      energy += (bass - energy) * 0.15;
      if (s && bass - lastBass > 0.12 && rings.length < 6) rings.push({ r: 0, life: 1 });
      lastBass = bass;

      // Fade what's there (trails) without painting black over the wallpaper.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0, 0, 0, ${still ? 1 : 0.28})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      // Waves: Xbox green, Winamp amber, cyan.
      const waves: [string, number, number][] = [
        ['124, 211, 0', 1, mid],
        ['255, 170, 40', 1.6, bass],
        ['40, 200, 255', 2.3, treble],
      ];
      waves.forEach(([rgb, freq, level], k) => {
        const amp = h * (0.06 + level * 0.22);
        const base = h * (0.35 + k * 0.15);
        for (const [width, a] of [
          [8, 0.08],
          [3, 0.25],
          [1.2, 0.7],
        ] as const) {
          ctx.strokeStyle = `rgba(${rgb}, ${a})`;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (let x = 0; x <= w; x += 6) {
            const y =
              base +
              Math.sin(x / (w / (freq * 4)) + t / (700 + k * 300)) * amp +
              Math.sin(x / 37 + t / 250) * amp * 0.15;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      });

      // Beat rings from the centre.
      for (const ring of rings) {
        ring.r += dt * 0.25;
        ring.life -= dt / 1400;
        ctx.strokeStyle = `rgba(124, 211, 0, ${Math.max(0, ring.life) * 0.5})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, ring.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = rings.length - 1; i >= 0; i--)
        if ((rings[i]?.life ?? 0) <= 0) rings.splice(i, 1);

      // Burgers drifting in a slow spiral; they swell with the bass.
      const cx = w / 2;
      const cy = h / 2;
      const reach = Math.hypot(w, h) / 2;
      for (const b of burgers) {
        b.angle += b.speed * dt * (1 + energy * 2);
        b.spin += 0.0006 * dt;
        b.radius -= 0.00002 * dt * (1 + energy);
        if (b.radius < 0.05) b.radius = 1;
        const x = cx + Math.cos(b.angle) * b.radius * reach;
        const y = cy + Math.sin(b.angle) * b.radius * reach * 0.6;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(b.spin) * 0.4);
        drawBurger(ctx, b.size * (1 + energy * 0.8), b.hue, 0.35 + energy * 0.3);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
    };

    if (still) {
      frame(0);
      return () => removeEventListener('resize', resize);
    }

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = now - last;
      if (dt < FRAME_MS || document.hidden) return;
      last = now;
      frame(Math.min(dt, 100));
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
    };
  }
}
