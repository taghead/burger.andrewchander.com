import { Injectable, computed, signal } from '@angular/core';
import {
  POWERUPS,
  PowerUp,
  SKINS,
  SkinId,
  Stage,
  UPGRADES,
  UpgradeId,
  comboWindow,
  goldenChance,
  jackpot,
  pointsFor,
  upgradeCost,
} from './rules';
import { LEVELS, Level, SceneId, levelFor } from './levels';
import { logReference } from '../references';

const KEY = 'burger.game.v1';
/** While spamming, the clip changes at most this often (YouTube players are heavy). */
export const CLIP_COOLDOWN_MS = 1200;
/** Commercial breaks only when the last press was at least this long ago. */
export const AD_QUIET_MS = 4000;
/** How long a golden burger floats before it's gone. */
const GOLDEN_MS = 6000;

interface Saved {
  stage: Stage;
  best: number;
  bucks: number;
  levels: Record<UpgradeId, number>;
  skins: SkinId[];
  skin: SkinId;
  presses: number;
  /** Lifetime points: unlocks levels. */
  xp: number;
  /** The scene being played (any unlocked level). */
  scene: SceneId;
}

const FRESH: Saved = {
  stage: 'intro1',
  best: 0,
  bucks: 0,
  levels: { spatula: 0, grill: 0, sauce: 0, magnet: 0 },
  skins: ['classic'],
  skin: 'classic',
  presses: 0,
  xp: 0,
  scene: 'grill',
};

function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    if (!raw || typeof raw !== 'object') return structuredClone(FRESH);
    return {
      ...structuredClone(FRESH),
      ...raw,
      levels: { ...FRESH.levels, ...(raw.levels ?? {}) },
      skins: Array.isArray(raw.skins) ? raw.skins : ['classic'],
    };
  } catch {
    return structuredClone(FRESH);
  }
}

/** What a press of Consume Another should do besides scoring. */
export interface PressResult {
  /** Change to another clip (not every press while spamming). */
  changeClip: boolean;
  /** A commercial break is allowed (not while spamming or onboarding). */
  allowAd: boolean;
  /** Points scored by this press (0 outside the game). */
  points: number;
}

/** The burger game: onboarding, score, combos, power-ups and the shop. */
@Injectable({ providedIn: 'root' })
export class Game {
  private readonly saved = signal<Saved>(load());

  readonly stage = computed(() => this.saved().stage);
  readonly best = computed(() => this.saved().best);
  readonly bucks = computed(() => this.saved().bucks);
  readonly levels = computed(() => this.saved().levels);
  readonly skins = computed(() => this.saved().skins);
  readonly skin = computed(() => this.saved().skin);
  readonly playing = computed(() => this.stage() === 'play');
  readonly xp = computed(() => this.saved().xp);
  /** The highest level unlocked. */
  readonly level = computed(() => levelFor(this.xp()));
  /** The scene on screen (only while playing). */
  readonly scene = computed<Level | null>(() =>
    this.playing() ? (LEVELS.find((l) => l.id === this.saved().scene) ?? LEVELS[0]!) : null,
  );
  /** Bumped on every scoring press, so the scene can react. */
  readonly pressTick = signal(0);
  /** A level-up banner, while it shows. */
  readonly levelUp = signal<Level | null>(null);

  /** Presses so far in "click it 3 times". */
  readonly introCount = signal(0);
  readonly score = signal(0);
  readonly combo = signal(0);
  /** Active power-ups and when each ends (ms since epoch). */
  readonly powers = signal<Partial<Record<PowerUp, number>>>({});
  /** A golden burger floating somewhere, if any (viewport %). */
  readonly golden = signal<{ id: number; x: number; y: number } | null>(null);
  /** "+12" pop-ups by the button. */
  readonly pops = signal<{ id: number; text: string; dx: number }[]>([]);
  /** The last thing that happened, for the toast (power-up, new best…). */
  readonly news = signal<{ id: number; text: string } | null>(null);

  private lastPress = 0;
  private lastChange = 0;
  private nextId = 0;
  private goldenTimer: ReturnType<typeof setTimeout> | null = null;
  private newsTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Grill Assistants earn while you watch.
    setInterval(() => {
      const grill = this.levels().grill;
      if (this.playing() && grill > 0) this.update((s) => ({ ...s, bucks: s.bucks + grill }));
    }, 1000);
  }

  private update(f: (s: Saved) => Saved): void {
    this.saved.update(f);
    try {
      localStorage.setItem(KEY, JSON.stringify(this.saved()));
    } catch {
      /* not remembered, fine */
    }
  }

  private setStage(stage: Stage): void {
    this.update((s) => ({ ...s, stage }));
  }

  /** On or off (from the side menu). Switching on again skips the intro. */
  toggle(): void {
    this.setStage(this.stage() === 'off' ? 'play' : 'off');
    this.golden.set(null);
  }

  finishStory(): void {
    this.setStage('play');
    this.flash('Game on! Spam Consume Another 🍔');
  }

  powered(p: PowerUp, now = Date.now()): boolean {
    return (this.powers()[p] ?? 0) > now;
  }

  press(now: number = Date.now()): PressResult {
    const since = now - this.lastPress;
    this.lastPress = now;
    switch (this.stage()) {
      case 'off':
        return { changeClip: true, allowAd: true, points: 0 };
      case 'intro1':
        this.setStage('intro3');
        this.introCount.set(0);
        return { changeClip: true, allowAd: false, points: 0 };
      case 'intro3': {
        const n = this.introCount() + 1;
        this.introCount.set(n);
        if (n >= 3) this.setStage('story');
        return { changeClip: true, allowAd: false, points: 0 };
      }
      case 'story':
        return { changeClip: false, allowAd: false, points: 0 };
      case 'play':
        return this.score1(now, since);
    }
  }

  private score1(now: number, since: number): PressResult {
    const levels = this.levels();
    const holding = since <= comboWindow(levels.sauce) || this.powered('sauce-rush', now);
    if (!holding) this.endRun();
    const combo = holding ? this.combo() + 1 : 1;
    this.combo.set(combo);
    const points = pointsFor(combo, levels.spatula, this.powered('frenzy', now));
    this.score.update((v) => v + points);
    const before = this.level();
    this.update((s) => ({
      ...s,
      bucks: s.bucks + points,
      presses: s.presses + 1,
      xp: s.xp + points,
    }));
    this.pressTick.update((n) => n + 1);
    const after = this.level();
    if (after.n > before.n) this.reachLevel(after);
    this.pop(`+${points}`);
    if (!this.golden() && Math.random() < goldenChance(levels.magnet)) this.spawnGolden();

    const changeClip = now - this.lastChange >= CLIP_COOLDOWN_MS;
    if (changeClip) this.lastChange = now;
    return { changeClip, allowAd: changeClip && since >= AD_QUIET_MS, points };
  }

  /** The combo dropped: the run's score may be a new best. */
  private endRun(): void {
    const run = this.score();
    if (run > this.best()) {
      this.update((s) => ({ ...s, best: run }));
      if (run >= 20) this.flash(`New high score: ${run.toLocaleString('en')}!`);
    }
    this.score.set(0);
    this.combo.set(0);
  }

  /** A new level: announce it and go there. */
  private reachLevel(level: Level): void {
    this.update((s) => ({ ...s, scene: level.id }));
    this.levelUp.set(level);
    setTimeout(() => this.levelUp.update((l) => (l === level ? null : l)), 3600);
    logReference(`Level ${level.n}: ${level.name}`, level.tagline, level.ref);
  }

  /** Go to any unlocked level's scene. */
  goTo(id: SceneId): boolean {
    const level = LEVELS.find((l) => l.id === id);
    if (!level || level.unlockAt > this.xp()) return false;
    this.update((s) => ({ ...s, scene: id }));
    logReference(`Scene: ${level.name}`, level.pov, level.ref);
    return true;
  }

  private pop(text: string): void {
    const p = { id: this.nextId++, text, dx: Math.round((Math.random() * 2 - 1) * 40) };
    this.pops.update((list) => [...list, p].slice(-8));
    setTimeout(() => this.pops.update((list) => list.filter((x) => x.id !== p.id)), 900);
  }

  flash(text: string): void {
    this.news.set({ id: this.nextId++, text });
    if (this.newsTimer) clearTimeout(this.newsTimer);
    this.newsTimer = setTimeout(() => this.news.set(null), 3000);
  }

  spawnGolden(): void {
    const g = { id: this.nextId++, x: 10 + Math.random() * 75, y: 20 + Math.random() * 55 };
    this.golden.set(g);
    if (this.goldenTimer) clearTimeout(this.goldenTimer);
    this.goldenTimer = setTimeout(() => this.golden.set(null), GOLDEN_MS);
  }

  /** The golden burger was caught: a random power-up. */
  catchGolden(now = Date.now(), random = Math.random): PowerUp {
    this.golden.set(null);
    const kinds: PowerUp[] = ['frenzy', 'sauce-rush', 'jackpot'];
    const kind = kinds[Math.floor(random() * kinds.length)] ?? 'frenzy';
    const p = POWERUPS[kind];
    if (kind === 'jackpot') {
      const bucks = jackpot(this.levels().spatula);
      this.update((s) => ({ ...s, bucks: s.bucks + bucks }));
      this.flash(`${p.name}! +${bucks} Bun Bucks`);
    } else {
      this.powers.update((all) => ({ ...all, [kind]: now + p.ms }));
      this.flash(`${p.name}! ${p.detail} for ${p.ms / 1000}s`);
    }
    return kind;
  }

  nextCost(id: UpgradeId): number | null {
    const u = UPGRADES.find((x) => x.id === id)!;
    const level = this.levels()[id];
    return level >= u.max ? null : upgradeCost(u, level);
  }

  buyUpgrade(id: UpgradeId): boolean {
    const cost = this.nextCost(id);
    if (cost === null || this.bucks() < cost) return false;
    this.update((s) => ({
      ...s,
      bucks: s.bucks - cost,
      levels: { ...s.levels, [id]: s.levels[id] + 1 },
    }));
    return true;
  }

  /** Buys a skin (if not owned and affordable) and wears it. */
  useSkin(id: SkinId): boolean {
    const skin = SKINS.find((x) => x.id === id)!;
    const owned = this.skins().includes(id);
    if (!owned && this.bucks() < skin.cost) return false;
    this.update((s) => ({
      ...s,
      bucks: owned ? s.bucks : s.bucks - skin.cost,
      skins: owned ? s.skins : [...s.skins, id],
      skin: id,
    }));
    return true;
  }

  /** Back to zero (and the intro), after the player confirms. */
  reset(): void {
    this.saved.set(structuredClone(FRESH));
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* fine */
    }
    this.score.set(0);
    this.combo.set(0);
    this.powers.set({});
    this.golden.set(null);
  }
}
