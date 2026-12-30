import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Game } from '../game/game';
import {
  DEDUCTION,
  KEYS,
  KEYS_TO_ENTER,
  LABYRINTH,
  MAX_STAMINA,
  SPOTS,
  Spot,
  nearby,
} from './case';
import { Detective } from './detective';
import { Camera, World, doorZ, walk } from './world';

const STEP_ICON: Record<string, string> = { manager: '📺', buddy: '🍔', robes: '🕯️' };

/**
 * The detective game on screen: the 3D street or labyrinth (WebGL), first-person
 * controls (WASD or arrows, drag to look, on-screen buttons for touch), what's in reach,
 * your keys and stamina, the riddles and the final deduction. Without WebGL (or for
 * screen readers and keyboards), a list of places to go to plays the same game.
 */
@Component({
  selector: 'app-detective',
  templateUrl: './detective-view.html',
  styleUrl: './detective-view.sass',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKey($event, true)',
    '(document:keyup)': 'onKey($event, false)',
  },
})
export class DetectiveView {
  protected readonly case = inject(Detective);
  protected readonly game = inject(Game);
  protected readonly keys = KEYS;
  protected readonly spots = SPOTS;
  protected readonly maxStamina = MAX_STAMINA;
  protected readonly needed = KEYS_TO_ENTER;
  protected readonly total = LABYRINTH.length;
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  /** No WebGL2: play from the list of places. */
  protected readonly flat = signal(false);
  protected readonly cam = signal<Camera>({ x: 0, z: 2, yaw: 0, pitch: 0 });
  protected readonly panel = signal<'none' | 'keys' | 'places'>('none');
  /** The deduction: panel order picked so far, and the shuffled panels. */
  protected readonly picked = signal<number[]>([]);
  protected readonly shuffled = [2, 0, 3, 1];
  protected readonly deduction = DEDUCTION;

  /** What's in reach right now. */
  protected readonly reach = computed<Spot | null>(() => {
    const c = this.cam();
    return this.case.save().phase === 'investigate' ? (nearby(c.x, c.z)[0] ?? null) : null;
  });
  /** In the labyrinth: at the next door? */
  protected readonly atDoor = computed(() => {
    const st = this.case.step();
    return !!st && this.cam().z <= doorZ(this.case.save().step) + 1.6;
  });
  protected readonly stepIcon = computed(() => {
    const st = this.case.step();
    if (!st) return '🧩';
    return st.kind === 'duel' ? (STEP_ICON[st.who] ?? '❓') : st.kind === 'riddle' ? '💨' : '🧩';
  });

  private world: World | null = null;
  private readonly held = new Set<string>();
  private raf = 0;
  private last = 0;
  private readonly start = performance.now();
  private drag: { x: number; y: number } | null = null;

  constructor() {
    afterNextRender(() => {
      const c = this.canvas()?.nativeElement;
      try {
        if (!c) throw new Error('no canvas');
        this.world = new World(c);
      } catch {
        this.flat.set(true);
        this.panel.set('places');
        return;
      }
      this.loop(performance.now());
    });
    // The scene follows the phase; entering the labyrinth starts at its mouth.
    effect(() => {
      const phase = this.case.save().phase;
      const scene = phase === 'labyrinth' || phase === 'solved' ? 'labyrinth' : 'street';
      if (this.world && this.world.scene !== scene) {
        this.world.setScene(scene);
        this.cam.set({ x: 0, z: 2, yaw: 0, pitch: 0 });
      }
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.raf));
  }

  private loop(now: number): void {
    const dt = Math.min(0.25, (now - (this.last || now)) / 1000);
    this.last = now;
    if (!this.game.chapter()) this.move(dt);
    const save = this.case.save();
    const labyrinth = save.phase !== 'investigate';
    const sprites = labyrinth
      ? this.case.step()
        ? [
            {
              at: [0, doorZ(save.step) + 0.8] as [number, number],
              icon: this.stepIcon(),
              person: true,
              fresh: true,
            },
          ]
        : []
      : SPOTS.map((s) => ({
          at: s.at,
          icon: s.icon,
          person: !!s.person,
          fresh: !save.seen.includes(s.id),
        }));
    this.world?.draw(this.cam(), (now - this.start) / 1000, sprites);
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  private move(dt: number): void {
    const h = this.held;
    const fwd =
      (h.has('w') || h.has('arrowup') || h.has('up') ? 1 : 0) -
      (h.has('s') || h.has('arrowdown') || h.has('down') ? 1 : 0);
    const turn =
      (h.has('arrowright') || h.has('right') ? 1 : 0) -
      (h.has('arrowleft') || h.has('left') ? 1 : 0);
    const strafe = (h.has('d') ? 1 : 0) - (h.has('a') ? 1 : 0);
    if (!fwd && !turn && !strafe) return;
    const c = this.cam();
    const turned = { ...c, yaw: c.yaw + turn * dt * 2.2 };
    const scene = this.case.save().phase === 'investigate' ? 'street' : 'labyrinth';
    this.cam.set(walk(turned, fwd * dt * 3.2, strafe * dt * 2.6, scene, this.case.save().step));
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    // the reader has the keys (and the key that just closed it isn't ours either)
    if (
      this.game.chapter() ||
      e.defaultPrevented ||
      (e.target as HTMLElement | null)?.closest('app-novel')
    )
      return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      if ((e.target as HTMLElement | null)?.closest('button, input')) return;
      e.preventDefault();
      if (down) this.held.add(k);
      else this.held.delete(k);
    } else if (
      down &&
      (k === 'e' || k === 'enter') &&
      !(e.target as HTMLElement | null)?.closest('button')
    ) {
      e.preventDefault();
      this.use();
    } else if (down && k === 'k') this.panel.update((p) => (p === 'keys' ? 'none' : 'keys'));
    else if (down && k === 'escape') this.panel.set('none');
  }

  /** On-screen buttons (touch): held while pressed. */
  protected hold(dir: string, on: boolean): void {
    if (on) this.held.add(dir);
    else this.held.delete(dir);
  }

  protected dragStart(e: PointerEvent): void {
    this.drag = { x: e.clientX, y: e.clientY };
  }
  protected dragMove(e: PointerEvent): void {
    if (!this.drag) return;
    const dx = e.clientX - this.drag.x;
    const dy = e.clientY - this.drag.y;
    this.drag = { x: e.clientX, y: e.clientY };
    const c = this.cam();
    this.cam.set({
      ...c,
      yaw: c.yaw + dx * 0.005,
      pitch: Math.max(-0.6, Math.min(0.6, c.pitch - dy * 0.004)),
    });
  }
  protected dragEnd(): void {
    this.drag = null;
  }

  /** Investigate what's in reach, or open the next door. */
  protected use(): void {
    const spot = this.reach();
    if (spot) return this.case.interact(spot);
    if (this.atDoor() || this.flat()) this.openDoor();
  }

  protected openDoor(): void {
    const st = this.case.step();
    if (!st) return;
    this.case.message.set(null);
    if (st.kind === 'duel') this.case.duel();
    if (st.kind === 'deduction') this.picked.set([]);
  }

  /** Go straight to a place (the list of places). */
  protected goTo(s: Spot): void {
    this.cam.set({ x: s.at[0], z: s.at[1] + 1, yaw: 0, pitch: 0 });
    if (!this.flat()) this.panel.set('none');
    this.case.interact(s);
  }

  protected riddle(option: string): void {
    const st = this.case.step();
    if (st?.kind !== 'riddle') return;
    this.case.answer(option === st.answer, st.win);
  }

  protected pick(i: number): void {
    const order = [...this.picked(), i];
    this.picked.set(order);
    if (order.length === DEDUCTION.length) {
      const right = order.every((v, k) => v === k);
      this.case.answer(right, 'The panels click into place. You see it all, start to finish.');
      if (!right) setTimeout(() => this.picked.set([]), 900);
    }
  }

  protected leave(): void {
    this.held.clear();
    this.case.close();
  }
}
