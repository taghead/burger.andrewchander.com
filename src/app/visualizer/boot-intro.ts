import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { drawBurger } from './visualizer-background';

const SEEN_KEY = 'burger.intro.seen';
const noop = (): void => undefined;
const DURATION = 2600;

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
    }, 450);
    setTimeout(() => root.classList.remove('burger-assemble'), 1600);
  }

  private run(): () => void {
    const canvas = this.canvas()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      this.finish();
      return noop;
    }
    const w = (canvas.width = Math.round(innerWidth * 0.6));
    const h = (canvas.height = Math.round(innerHeight * 0.6));
    const cx = w / 2;
    const cy = h / 2;
    const reach = Math.hypot(w, h) * 0.6;
    const ribbons = Array.from({ length: 7 }, (_, i) => ({
      start: (i / 7) * Math.PI * 2,
      turn: 2.2 + (i % 3) * 0.5,
      width: 3 + (i % 3) * 2,
    }));
    const begin = performance.now();
    let raf = 0;

    const draw = (now: number) => {
      const p = Math.min(1, (now - begin) / DURATION);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      // 0 → 0.55: ribbons spiral inwards and meet in the middle.
      const swirl = Math.min(1, p / 0.55);
      for (const r of ribbons) {
        for (const [lw, a] of [
          [r.width * 4, 0.06],
          [r.width, 0.35],
        ] as const) {
          ctx.strokeStyle = `rgba(110, 230, 40, ${a})`;
          ctx.lineWidth = lw;
          ctx.beginPath();
          for (let s = 0; s <= 1.001; s += 0.04) {
            const k = Math.max(0, swirl - (1 - s) * 0.6);
            const rad = reach * (1 - k) ** 1.6;
            const ang = r.start + k * r.turn * Math.PI;
            const x = cx + Math.cos(ang) * rad;
            const y = cy + Math.sin(ang) * rad * 0.7;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }

      // 0.45 → 0.8: a glowing core grows, with the burger in it.
      const core = Math.max(0, Math.min(1, (p - 0.45) / 0.35));
      if (core > 0) {
        const size = Math.min(w, h) * (0.14 + core * 0.2);
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 2.2);
        glow.addColorStop(0, `rgba(200, 255, 150, ${0.9 * core})`);
        glow.addColorStop(0.4, `rgba(110, 230, 40, ${0.5 * core})`);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(core, core);
        drawBurger(ctx, size, 95, Math.min(1, core * 1.4));
        ctx.restore();
      }

      // 0.85 → 1: flash, then hand over to the page.
      const flash = Math.max(0, (p - 0.85) / 0.15);
      if (flash > 0) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(230, 255, 210, ${flash * 0.6})`;
        ctx.fillRect(0, 0, w, h);
      }
      if (p >= 1) this.finish();
      else raf = requestAnimationFrame(draw);
    };
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }
}
