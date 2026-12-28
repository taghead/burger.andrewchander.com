import {
  Component,
  ElementRef,
  Injectable,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Clip } from '../clips';
import { drawBurger } from '../visualizer/visualizer-background';
import { CAPTIONS, EFFECTS, EffectKind, pickEffect } from './pick';
import { Recent, fresh } from '../karma';
import { Sound } from './sound.service';
import { CAPTION_REFS, MOMENT_REFS, logReference } from '../references';

interface Moment {
  id: number;
  kind: EffectKind;
  caption: string;
  still: boolean;
}

const DURATION: Record<EffectKind, number> = {
  explode: 2600,
  anime: 4200,
  dance: 3600,
  tensho: 2000,
  magnum: 2900,
  bride: 3000,
  dragon: 2500,
  chapter: 3000,
  creep: 3800,
  commercial: 2700,
  berserk: 2800,
  eva: 3400,
  status: 3600,
  regress: 2800,
  murim: 3400,
  messages: 3800,
  trial: 2800,
  charm: 3800,
  itemget: 3200,
};

const SOUND: Record<EffectKind, Parameters<Sound['effect']>[0]> = {
  explode: 'boom',
  anime: 'chime',
  dance: 'beat',
  tensho: 'whoosh',
  magnum: 'bang',
  bride: 'shing',
  dragon: 'whoosh',
  chapter: 'static',
  creep: 'creep',
  commercial: 'static',
  berserk: 'bang',
  eva: 'alarm',
  status: 'chime',
  regress: 'rewind',
  murim: 'shing',
  messages: 'creep',
  trial: 'bang',
  charm: 'creep',
  itemget: 'chime',
};

/** Starts the burger moments ("Consume Another" calls maybe()). */
@Injectable({ providedIn: 'root' })
export class Effects {
  private readonly sound = inject(Sound);
  readonly current = signal<Moment | null>(null);
  /** The last few moments and captions, so they don't come round again too soon. */
  private readonly recentKinds = new Recent('burger.recent.moments', 8);
  private readonly recentCaptions = new Recent('burger.recent.captions', 24);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private nextId = 0;

  /** Maybe set off a moment that fits the clip about to play. */
  maybe(clip: Clip | null | undefined): void {
    // Never cut a moment short (the walking girl used to vanish on the next press).
    if (this.current()) return;
    const kind = pickEffect(clip, this.recentKinds.list);
    if (kind) this.play(kind);
  }

  play(kind: EffectKind): void {
    const still =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const caption = fresh(CAPTIONS[kind], this.recentCaptions.list, (c) => c) ?? '';
    this.recentKinds.push(kind);
    this.recentCaptions.push(caption);
    if (this.timer) clearTimeout(this.timer);
    this.current.set({ id: this.nextId++, kind, caption, still });
    logReference('Burger moment', caption, CAPTION_REFS[caption] ?? MOMENT_REFS[kind]);
    void this.sound.effect(SOUND[kind]);
    this.timer = setTimeout(() => this.current.set(null), still ? 2200 : DURATION[kind]);
  }
}

/**
 * The layer the moments play on: full screen, above everything, never in the way
 * of clicks, hidden from screen readers (the caption is decoration). With reduced
 * motion, only a still caption card shows.
 */
@Component({
  selector: 'app-effects-layer',
  templateUrl: './effects.html',
  styleUrls: ['./effects.sass', './effects-nods.sass'],
})
export class EffectsLayer {
  protected readonly effects = inject(Effects);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  /** Bullet holes / burgers at random places, chosen per moment. */
  protected readonly spots = signal<{ x: number; y: number; r: number }[]>([]);
  /** Plum blossom petals for the Murim moment. */
  protected readonly petals = Array.from({ length: 16 }, (_, i) => ({
    x: (i * 6.3 + 3) % 100,
    delay: (i * 0.23) % 1.6,
    speed: 2.4 + ((i * 0.37) % 1.2),
  }));
  /** Glowing messages left on the floor by other diners. */
  protected readonly floorMessages = [
    'burger ahead',
    'try bun, but hole',
    'be wary of left pickle',
  ];

  constructor() {
    // Preview a moment: add ?moment=bride (or explode, anime, dance…) to the address.
    const wanted = new URLSearchParams(location.search).get('moment') as EffectKind | null;
    if (wanted && EFFECTS.includes(wanted)) setTimeout(() => this.effects.play(wanted), 800);

    effect(() => {
      const m = this.effects.current();
      if (!m || m.still) return;
      this.spots.set(
        Array.from({ length: 3 }, () => ({
          x: 15 + Math.random() * 70,
          y: 15 + Math.random() * 60,
          r: Math.random() * 360,
        })),
      );
      const shake = ['explode', 'magnum', 'dragon', 'berserk'].includes(m.kind);
      if (shake) {
        document.documentElement.classList.remove('burger-shake');
        void document.documentElement.offsetWidth; // restart the animation
        document.documentElement.classList.add('burger-shake');
        setTimeout(() => document.documentElement.classList.remove('burger-shake'), 700);
      }
      if (m.kind === 'explode' || m.kind === 'commercial')
        requestAnimationFrame(() => this.animateCanvas(m));
    });
  }

  /** Burger pieces flying apart, or TV static. */
  private animateCanvas(m: Moment): void {
    const canvas = this.canvas()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const scale = m.kind === 'commercial' ? 0.25 : 0.5;
    const w = (canvas.width = Math.round(innerWidth * scale));
    const h = (canvas.height = Math.round(innerHeight * scale));
    const start = performance.now();
    const colours = ['#e8a33d', '#6b3a1e', '#5fbf2a', '#ffd23f', '#d9302c', '#f6e7c1'];
    const parts = Array.from({ length: 70 }, () => {
      const a = Math.random() * Math.PI * 2;
      const v = 3 + Math.random() * 9;
      return {
        x: w / 2,
        y: h / 2,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 4,
        s: 4 + Math.random() * 10,
        spin: Math.random() * 6,
        c: colours[Math.floor(Math.random() * colours.length)] ?? '#e8a33d',
        burger: Math.random() < 0.12,
      };
    });
    const step = (now: number) => {
      if (this.effects.current()?.id !== m.id) return;
      const t = now - start;
      ctx.clearRect(0, 0, w, h);
      if (m.kind === 'commercial') {
        const img = ctx.createImageData(w, h);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = Math.random() * 255;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 150;
        }
        ctx.putImageData(img, 0, 0);
      } else {
        for (const p of parts) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.25;
          p.spin += 0.1;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin);
          if (p.burger) drawBurger(ctx, p.s * 2.4, 38, Math.max(0, 1 - t / 2400));
          else {
            ctx.globalAlpha = Math.max(0, 1 - t / 2400);
            ctx.fillStyle = p.c;
            ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
          }
          ctx.restore();
        }
      }
      if (t < DURATION[m.kind]) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
