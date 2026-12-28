import { Injectable, signal } from '@angular/core';

/**
 * "Pile-up": every press of Consume Another pops the clip that was playing out into
 * its own little window somewhere else on screen, still playing. Windows look for
 * free space; press fast enough and they start landing on top of each other.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Presses this close together (ms) count as "fast". */
export const FAST_MS = 1200;
/** From this many fast presses in a row, windows may overlap. */
export const OVERLAP_STREAK = 3;
/** Most windows at once (the oldest closes first): YouTube players are heavy. */
export function maxWindows(viewportWidth: number): number {
  return viewportWidth < 600 ? 3 : 6;
}

/** A window's size for the viewport: about a quarter of the width, 16:9. */
export function windowSize(viewportWidth: number): { w: number; h: number } {
  const w = Math.round(
    Math.min(360, Math.max(200, viewportWidth * (viewportWidth < 600 ? 0.6 : 0.24))),
  );
  return { w, h: Math.round((w * 9) / 16) + 28 };
}

export function overlaps(a: Rect, b: Rect, gap = 8): boolean {
  return (
    a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap
  );
}

/** What a new window should keep away from. */
export interface Obstacles {
  /** The other pile-up windows. */
  windows: readonly Rect[];
  /** The main player. */
  main?: Rect | null;
  /** Never covered, whatever happens: the Consume Another button. */
  keepClear?: readonly Rect[];
}

/**
 * Where the next window goes: a random free spot inside the viewport, below the
 * header. Normal presses look for a spot clear of everything; failing that, one that
 * only overlaps other windows (never the main player). Fast presses (piling on) may
 * land anywhere, main player included. The button is never covered.
 */
export function place(
  size: { w: number; h: number },
  viewport: { w: number; h: number },
  around: Obstacles,
  pilingOn: boolean,
  random: () => number = Math.random,
): Rect {
  const keepClear = around.keepClear ?? [];
  const main = around.main ? [around.main] : [];
  if (pilingOn) return spot(size, viewport, [], keepClear, random) ?? fallback(size);
  // Shrink before giving up: smaller windows fit in the margins beside the player.
  const sizes = [1, 0.8, 0.65].map((k) => scaled(size, k)).filter((s) => s.w >= 160);
  const steps: (readonly Rect[])[] = [
    [...around.windows, ...main, ...keepClear],
    [...main, ...keepClear],
  ];
  for (const avoid of steps) {
    for (const s of sizes) {
      const r = spot(s, viewport, around.windows.concat(main), avoid, random);
      if (r) return r;
    }
  }
  return spot(size, viewport, [], keepClear, random) ?? fallback(size);
}

function scaled(size: { w: number; h: number }, k: number) {
  const w = Math.round(size.w * k);
  return { w, h: Math.round(((size.h - 28) * w) / size.w) + 28 };
}

function fallback(size: { w: number; h: number }): Rect {
  return { x: 8, y: TOP, ...size };
}

const TOP = 72;

/**
 * A random free spot for a window of `size`, clear of everything in `avoid`. The
 * candidates are a 16px grid plus every position flush against an obstacle or the
 * screen edge (free space is often a thin strip the grid would step over).
 */
function spot(
  size: { w: number; h: number },
  viewport: { w: number; h: number },
  edges: readonly Rect[],
  avoid: readonly Rect[],
  random: () => number,
): Rect | undefined {
  const maxX = Math.max(8, viewport.w - size.w - 8);
  const maxY = Math.max(TOP, viewport.h - size.h - 8);
  const within = (v: number, lo: number, hi: number) => v >= lo && v <= hi;
  const xs = new Set<number>([maxX]);
  const ys = new Set<number>([maxY]);
  for (let x = 8; x <= maxX; x += 16) xs.add(x);
  for (let y = TOP; y <= maxY; y += 16) ys.add(y);
  for (const o of [...edges, ...avoid]) {
    for (const x of [Math.ceil(o.x + o.w + 9), Math.floor(o.x - size.w - 9)])
      if (within(x, 8, maxX)) xs.add(x);
    for (const y of [Math.ceil(o.y + o.h + 9), Math.floor(o.y - size.h - 9)])
      if (within(y, TOP, maxY)) ys.add(y);
  }
  const free: Rect[] = [];
  for (const y of ys) {
    for (const x of xs) {
      const r = { x, y, ...size };
      if (!avoid.some((t) => overlaps(r, t))) free.push(r);
    }
  }
  return free[Math.floor(random() * free.length)];
}

const KEY = 'burger.pileup';

/** Whether pile-up is on (default) — switched from the side menu, remembered. */
@Injectable({ providedIn: 'root' })
export class PileUp {
  readonly enabled = signal(PileUp.load());

  private static load(): boolean {
    try {
      return localStorage.getItem(KEY) !== 'off';
    } catch {
      return true;
    }
  }

  toggle(): void {
    const on = !this.enabled();
    this.enabled.set(on);
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      /* not remembered, fine */
    }
  }
}
