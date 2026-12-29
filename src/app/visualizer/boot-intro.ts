import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';

const SEEN_KEY = 'burger.intro.seen';
const noop = (): void => undefined;
const DURATION = 2800;

/** Has the intro already played in this browser tab session (or is motion reduced)? */
export function introWanted(): boolean {
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    return sessionStorage.getItem(SEEN_KEY) !== '1';
  } catch {
    return false;
  }
}

/**
 * First visit of a session: an intro in the spirit of the original Xbox start-up.
 * Glowing green ribbons swirl in, meet in a bright core with a burger, flash,
 * and the page assembles itself (the `burger-assemble` class on <html> drives
 * the page's own fly-in animations in styles.sass). Click or any key skips it.
 * Never shown with reduced motion, and only once per tab session.
 */
@Component({
  selector: 'app-boot-intro',
  template: `
    @if (showing()) {
      <div class="intro" [class.leaving]="leaving()" aria-hidden="true" (click)="finish()">
        <canvas #canvas></canvas>
        <span class="skip">Click or press any key to skip</span>
      </div>
    }
  `,
  styleUrl: './boot-intro.sass',
})
export class BootIntro {
  protected readonly showing = signal(introWanted());
  protected readonly leaving = signal(false);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private stop: () => void = noop;

  constructor() {
    const destroyRef = inject(DestroyRef);
    if (this.showing()) document.documentElement.classList.add('burger-intro');
    afterNextRender(() => {
      if (!this.showing()) return;
      try {
        sessionStorage.setItem(SEEN_KEY, '1');
      } catch {
        /* storage blocked: it may play again next time, which is fine */
      }
      this.stop = this.run();
      const key = () => this.finish();
      addEventListener('keydown', key, { once: true });
      destroyRef.onDestroy(() => {
        removeEventListener('keydown', key);
        this.stop();
      });
    });
  }

  protected finish(): void {
    if (this.leaving() || !this.showing()) return;
    this.leaving.set(true);
    const root = document.documentElement;
    root.classList.remove('burger-intro');
    root.classList.add('burger-assemble');
    setTimeout(() => {
      this.stop();
      this.showing.set(false);
    }, 560);
    setTimeout(() => root.classList.remove('burger-assemble'), 1900);
  }

  private run(): () => void {
    const canvas = this.canvas()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      this.finish();
      return noop;
    }
    // Full resolution (capped at 2x) so the ribbons stay crisp.
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = (canvas.width = Math.round(innerWidth * dpr));
    const h = (canvas.height = Math.round(innerHeight * dpr));
    const cx = w / 2;
    const cy = h / 2;
    const unit = Math.min(w, h);
    const reach = Math.hypot(w, h) * 0.5;
    const ribbons = Array.from({ length: 7 }, (_, i) => ({
      start: (i / 7) * Math.PI * 2 + 0.3,
      turn: 1.6 + (i % 3) * 0.35,
      width: (2.2 + (i % 3) * 1.4) * dpr,
      delay: (i % 4) * 0.035,
    }));
    const sparks = Array.from({ length: 36 }, (_, i) => ({
      angle: (i / 36) * Math.PI * 2 + Math.sin(i * 7.3) * 0.2,
      speed: 0.6 + ((i * 37) % 10) / 14,
    }));
    const begin = performance.now();
    let raf = 0;
    let done = false;

    /** Where a ribbon is at progress k (0 far out, 1 at the ring). */
    const point = (r: (typeof ribbons)[number], k: number, spin: number, ring: number) => {
      const rad = ring + (reach - ring) * (1 - k) ** 1.8;
      const ang = r.start + k * r.turn * Math.PI + spin;
      return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.62] as const;
    };

    const draw = (now: number) => {
      const p = Math.min(1, (now - begin) / DURATION);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';

      // A soft breathing glow in the middle from the very start.
      const core = smooth(range(p, 0.42, 0.78));
      const breath = 0.08 + 0.05 * Math.sin(p * 18) + core * 0.9;
      glow(ctx, cx, cy, unit * (0.12 + core * 0.32), `rgba(150, 255, 90, ${breath})`);

      // 0.03 → 0.62: ribbons sweep in on smooth spirals with tapered tails, then
      // tighten into a spinning ring around the core.
      const ring = unit * (0.34 - core * 0.12);
      const spin = p * 2.4;
      const fadeOut = 1 - smooth(range(p, 0.8, 0.9));
      for (const r of ribbons) {
        const head = easeOut(range(p, r.delay, 0.6 + r.delay * 0.5));
        if (head <= 0) continue;
        const tail = Math.max(0, head - 0.55);
        // The tail in a few chunks, thin and faint to thick and bright at the head.
        const chunks = 8;
        const per = 6;
        for (let c = 0; c < chunks; c++) {
          const t = (c + 1) / chunks;
          const a = t * t * fadeOut;
          ctx.beginPath();
          for (let s = 0; s <= per; s++) {
            const k = tail + (head - tail) * ((c + s / per) / chunks);
            const [x, y] = point(r, k, spin, ring);
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.lineCap = c === chunks - 1 ? 'round' : 'butt';
          ctx.strokeStyle = `rgba(110, 230, 40, ${0.2 * a})`;
          ctx.lineWidth = r.width * 5 * (0.3 + t);
          ctx.stroke();
          ctx.strokeStyle = `rgba(${170 + 85 * t}, 255, ${90 + 140 * t * t}, ${0.85 * a})`;
          ctx.lineWidth = r.width * (0.25 + 0.75 * t);
          ctx.stroke();
        }
      }

      // 0.5 → 0.82: the burger springs out of the core.
      const pop = range(p, 0.5, 0.82);
      if (pop > 0) {
        ctx.globalCompositeOperation = 'source-over';
        const scale = elastic(pop);
        ctx.save();
        ctx.translate(cx, cy + Math.sin(p * 9) * unit * 0.006);
        ctx.scale(scale, scale);
        burger(ctx, unit * 0.26, Math.min(1, pop * 3));
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
      }

      // 0.78 → 0.95: a shockwave ring and sparks.
      const wave = range(p, 0.78, 0.95);
      if (wave > 0 && wave < 1) {
        const rad = unit * (0.2 + smooth(wave) * 0.9);
        ctx.strokeStyle = `rgba(200, 255, 160, ${0.7 * (1 - wave)})`;
        ctx.lineWidth = (2 + 10 * (1 - wave)) * dpr;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad, rad * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (const sp of sparks) {
          const d = unit * (0.15 + wave * 0.7 * sp.speed);
          ctx.fillStyle = `rgba(230, 255, 200, ${1 - wave})`;
          ctx.beginPath();
          ctx.arc(
            cx + Math.cos(sp.angle) * d,
            cy + Math.sin(sp.angle) * d * 0.62,
            2.2 * dpr,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }

      // 0.86 → 0.93: a quick white flash, then the page assembles behind the fade.
      const flash = smooth(range(p, 0.86, 0.93));
      if (flash > 0) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(245, 255, 235, ${flash * 0.92})`;
        ctx.fillRect(0, 0, w, h);
      }
      if (p >= 0.93 && !done) {
        done = true;
        this.finish();
      }
      if (p < 1) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }
}

/** 0 before a, 1 after b, linear between. */
function range(p: number, a: number, b: number): number {
  return Math.min(1, Math.max(0, (p - a) / (b - a)));
}

/** Ease in and out (cubic). */
function smooth(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Fast start, gentle landing. */
function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** A springy overshoot that settles at 1. */
function elastic(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.cos(t * Math.PI * 2.5) * Math.exp(-t * 6);
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colour: string,
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A proper burger: domed bun with seeds, lettuce, cheese, patty, bottom bun. */
function burger(ctx: CanvasRenderingContext2D, s: number, alpha: number): void {
  ctx.globalAlpha = alpha;
  // bottom bun
  ctx.fillStyle = '#d9913c';
  ctx.beginPath();
  ctx.roundRect(-s * 0.48, s * 0.16, s * 0.96, s * 0.2, s * 0.1);
  ctx.fill();
  // patty
  ctx.fillStyle = '#5a2e17';
  ctx.beginPath();
  ctx.roundRect(-s * 0.52, s * 0.0, s * 1.04, s * 0.18, s * 0.09);
  ctx.fill();
  // cheese with drips
  ctx.fillStyle = '#ffc928';
  ctx.beginPath();
  ctx.moveTo(-s * 0.54, -s * 0.03);
  ctx.lineTo(s * 0.54, -s * 0.03);
  ctx.lineTo(s * 0.5, s * 0.03);
  ctx.lineTo(s * 0.18, s * 0.03);
  ctx.quadraticCurveTo(s * 0.12, s * 0.14, s * 0.06, s * 0.03);
  ctx.lineTo(-s * 0.22, s * 0.03);
  ctx.quadraticCurveTo(-s * 0.28, s * 0.11, -s * 0.34, s * 0.03);
  ctx.lineTo(-s * 0.5, s * 0.03);
  ctx.closePath();
  ctx.fill();
  // lettuce: a wavy strip
  ctx.fillStyle = '#5cbf3a';
  ctx.beginPath();
  ctx.moveTo(-s * 0.56, -s * 0.06);
  for (let i = 0; i <= 12; i++) {
    const x = -s * 0.56 + (s * 1.12 * i) / 12;
    ctx.lineTo(x, -s * 0.06 + (i % 2 ? s * 0.05 : 0));
  }
  ctx.lineTo(s * 0.56, -s * 0.1);
  ctx.lineTo(-s * 0.56, -s * 0.1);
  ctx.closePath();
  ctx.fill();
  // top bun: a dome with a highlight
  const bun = ctx.createLinearGradient(0, -s * 0.5, 0, -s * 0.08);
  bun.addColorStop(0, '#f2b45a');
  bun.addColorStop(1, '#cf8030');
  ctx.fillStyle = bun;
  ctx.beginPath();
  ctx.moveTo(-s * 0.52, -s * 0.09);
  ctx.bezierCurveTo(-s * 0.52, -s * 0.52, s * 0.52, -s * 0.52, s * 0.52, -s * 0.09);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.18, -s * 0.33, s * 0.14, s * 0.05, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // sesame seeds
  ctx.fillStyle = '#fff3d6';
  for (const [x, y, r] of [
    [-0.28, -0.22, 0.4],
    [-0.08, -0.34, -0.2],
    [0.14, -0.3, 0.5],
    [0.3, -0.18, -0.4],
    [0.02, -0.18, 0.1],
    [-0.16, -0.12, -0.5],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x * s, y * s, s * 0.035, s * 0.018, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
