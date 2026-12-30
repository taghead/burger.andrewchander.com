import { Injectable, computed, effect, signal, untracked } from '@angular/core';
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
  POINT_SCALE,
  PRICE_SCALE,
  fmt,
  pointsFor,
  upgradeCost,
} from './rules';
import { FriendMoment, crew, crewMoments } from './friends';
import { ART_NAMES, GENRE_NAMES } from './art';
import { LEVELS, Level, levelById, levelFor, ritualTier, zodiac } from './levels';
import { CHAPTERS, Chapter, chapterForLevel } from './story';
import { logReference } from '../references';
import {
  CARD_CHANCE,
  CRIT_CHANCE,
  CRIT_MULT,
  Challenge,
  FEVER_MS,
  RARITY_ORDER,
  RARITY_VALUE,
  Rarity,
  announcement,
  boxPrize,
  feverAt,
  makeChallenge,
  onBeat,
  rollRarity,
  rollShiny,
  stageEvent,
} from './events';
import { GROOVES, grooveBpm } from '../remix/grooves';
import { PACK_COST, PACK_SIZE, Quest, QuestKind, newQuest, questReward, questText } from './quests';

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
  scene: string;
  /** Story chapters already seen. */
  chapters: string[];
  /** The dark turn: not asked yet, opted in, or kept light. */
  horror: 'ask' | 'on' | 'off';
  /** Save format (2: the 20× points economy). */
  v?: number;
  /** Reference cards collected, by work. */
  cards: Record<string, Card>;
  quests: Quest[];
  questSeq: number;
  /** The tallest burger tower. */
  towerBest: number;
}

export interface Card {
  count: number;
  rarity: Rarity;
  shiny: boolean;
}

/** A card being revealed. */
export interface CardDrop {
  id: number;
  work: string;
  note: string;
  motif: string;
  rarity: Rarity;
  shiny: boolean;
  duplicate: boolean;
  bucks: number;
}

const FRESH: Saved = {
  v: 2,
  cards: {},
  quests: [],
  questSeq: 0,
  towerBest: 0,
  stage: 'intro1',
  best: 0,
  bucks: 0,
  levels: { spatula: 0, grill: 0, sauce: 0, magnet: 0 },
  skins: ['classic'],
  skin: 'classic',
  presses: 0,
  xp: 0,
  scene: 'grill',
  chapters: [],
  horror: 'ask',
};

function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    if (!raw || typeof raw !== 'object') return structuredClone(FRESH);
    // Older saves: scale lifetime points and Bun Bucks to the 20× economy (stages ×10).
    if (!raw.v) {
      raw.xp = (raw.xp ?? 0) * PRICE_SCALE;
      raw.bucks = (raw.bucks ?? 0) * PRICE_SCALE;
      raw.best = (raw.best ?? 0) * POINT_SCALE;
    }
    raw.v = 2;
    return {
      ...structuredClone(FRESH),
      ...raw,
      levels: { ...FRESH.levels, ...(raw.levels ?? {}) },
      skins: Array.isArray(raw.skins) ? raw.skins : ['classic'],
      chapters: Array.isArray(raw.chapters) ? raw.chapters : [],
      cards: raw.cards && typeof raw.cards === 'object' ? raw.cards : {},
      quests: Array.isArray(raw.quests) ? raw.quests : [],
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
    this.playing() ? (levelById(this.saved().scene) ?? LEVELS[0]!) : null,
  );
  /** Bumped on every scoring press, so the scene can react. */
  readonly pressTick = signal(0);
  /** A level-up banner, while it shows. */
  readonly levelUp = signal<Level | null>(null);
  /** The story chapter on screen (the visual novel), if any. */
  readonly chapter = signal<Chapter | null>(null);
  readonly chaptersSeen = computed(() => this.saved().chapters);
  readonly horror = computed(() => this.saved().horror);
  /**
   * How far the story has turned (drives the art): 0 before any chapter, then the
   * act of the latest chapter seen. Kept light (horror off) caps it at 1.
   */
  readonly act = computed(() => {
    if (!this.playing()) return 0;
    const seen = CHAPTERS.filter((c) => this.saved().chapters.includes(c.id));
    const act = Math.max(0, ...seen.map((c) => c.act));
    return this.horror() === 'off' ? Math.min(act, 1) : act;
  });
  /**
   * The ritual in the background (0 none … 5 complete), by stages reached in threes.
   * Only once the player has chosen to continue into the dark chapters.
   */
  readonly ritual = computed(() =>
    this.playing() && this.horror() === 'on' ? ritualTier(this.level().n) : 0,
  );
  /** Friends met so far, their hearts, and who's on the night shift. */
  readonly crew = computed(() =>
    this.playing() ? crew(this.level().n, this.horror() === 'on') : [],
  );
  /** A friend moment on screen (joined, a new heart and memory, or reassigned). */
  readonly friendMoment = signal<FriendMoment | null>(null);
  /** "To Be Continued ⟸" after a chapter ends (a JoJo nod). */
  readonly continued = signal(0);
  private readonly moments: FriendMoment[] = [];
  private momentTimer: ReturnType<typeof setTimeout> | null = null;

  private showMoment(): void {
    if (this.momentTimer) return;
    const m = this.moments.shift();
    if (!m) return this.friendMoment.set(null);
    this.friendMoment.set(m);
    logReference(
      `Friend: ${m.friend.name} (${m.kind === 'heart' ? `${'♥'.repeat(m.hearts)}` : m.kind})`,
      m.text,
      { work: 'an original friend', note: m.friend.who },
    );
    this.momentTimer = setTimeout(() => {
      this.momentTimer = null;
      this.showMoment();
    }, 5200);
  }

  /** The burger, as the story sees it. */
  readonly icon = computed(() => (this.act() >= 2 ? '🥩' : '🍔'));

  /** Presses so far in "click it 3 times". */
  readonly introCount = signal(0);
  readonly score = signal(0);
  readonly combo = signal(0);
  /** Active power-ups and when each ends (ms since epoch). */
  readonly powers = signal<Partial<Record<PowerUp, number>>>({});
  /** A golden burger floating somewhere, if any (viewport %). */
  readonly golden = signal<{ id: number; x: number; y: number } | null>(null);
  /** The stage event in progress (boss, rush, rhythm, rain, double, mystery). */
  readonly challenge = signal<Challenge | null>(null);
  /** FEVER until this time (ms). */
  readonly feverUntil = signal(0);
  /** The announcer's latest call. */
  readonly call = signal<{ id: number; text: string } | null>(null);
  /** A card flipping in. */
  readonly cardDrop = signal<CardDrop | null>(null);
  /** The last critical hit (for the shake). */
  readonly crit = signal(0);
  readonly cards = computed(() => this.saved().cards);
  readonly quests = computed(() => this.saved().quests);
  readonly towerBest = computed(() => this.saved().towerBest);
  /** The burger tower that toppled (for its fall). */
  readonly toppled = signal<{ id: number; height: number } | null>(null);
  /** Confetti bursts (boss beaten, legendary card, quest done, case closed). */
  readonly confetti = signal(0);
  private lastEventEnd = 0;
  private dropId = 0;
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
    // Three quests whenever the game is on.
    effect(() => {
      if (this.playing()) untracked(() => this.fillQuests());
    });
    // Grill Assistants earn while you watch.
    setInterval(() => {
      const grill = this.levels().grill;
      if (this.playing() && grill > 0)
        this.update((s) => ({ ...s, bucks: s.bucks + grill * POINT_SCALE }));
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
    // FEVER at a 50 combo (and every 100 after), and the announcer.
    if (feverAt(combo)) this.startFever(now);
    const shout = announcement(combo);
    if (shout) this.call.set({ id: now, text: shout });
    const ch = this.challenge();
    const isCrit = Math.random() < CRIT_CHANCE;
    const boost =
      (now < this.feverUntil() ? 2 : 1) *
      (ch?.kind === 'double' && !ch.result ? 2 : 1) *
      (isCrit ? CRIT_MULT : 1);
    const points = Math.round(
      pointsFor(combo, levels.spatula, this.powered('frenzy', now)) * boost,
    );
    if (isCrit) {
      this.crit.set(now);
      this.quest('crits');
    }
    this.quest('presses');
    this.quest('combo', combo, true);
    if (ch && !ch.result) this.challengePress(ch, now, isCrit);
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
    if (after.n > before.n) this.reachLevel(after, before.n);
    this.pop(isCrit ? `CRIT +${fmt(points)}!` : `+${fmt(points)}`);
    if (!this.golden() && Math.random() < goldenChance(levels.magnet)) this.spawnGolden();

    const changeClip = now - this.lastChange >= CLIP_COOLDOWN_MS;
    if (changeClip) this.lastChange = now;
    return { changeClip, allowAd: changeClip && since >= AD_QUIET_MS, points };
  }

  // ---------- stage events, cards, fever ----------

  readonly fever = computed(() => this.feverUntil() > 0);

  private startFever(now: number): void {
    this.feverUntil.set(now + FEVER_MS);
    this.quest('fever');
    setTimeout(() => {
      if (Date.now() >= this.feverUntil()) this.feverUntil.set(0);
    }, FEVER_MS + 50);
  }

  /** A stage may start an event (not over another, nor right after one, nor over the story). */
  private maybeEvent(level: Level, now: number): void {
    const kind = stageEvent(level.n);
    if (!kind || this.challenge() || now - this.lastEventEnd < 3000 || this.chapter()) return;
    // not over a chapter that's about to play
    const ch = chapterForLevel(level.n);
    if (ch && !this.saved().chapters.includes(ch.id) && !(ch.act >= 3 && this.horror() === 'off'))
      return;
    const c = makeChallenge(kind, level.n, now, {
      bpm: grooveBpm(GROOVES[level.genre], 0),
      face: level.motif || '🍔',
      name: `${level.name} Guardian`,
    });
    this.challenge.set(c);
    logReference(`Event: ${c.title}`, c.blurb, level.ref);
    if (kind === 'rain')
      for (let k = 0; k < 5; k++) setTimeout(() => this.spawnGolden(), 300 + k * 1200);
    setTimeout(() => {
      const cur = this.challenge();
      if (cur && cur.startedAt === c.startedAt && !cur.result)
        this.endChallenge(cur, c.goal === 0 ? 'won' : 'lost');
    }, c.endsAt - now);
  }

  private challengePress(c: Challenge, now: number, isCrit: boolean): void {
    if (now > c.endsAt) return;
    let progress = c.progress;
    if (c.kind === 'rush') progress++;
    else if (c.kind === 'boss') progress += isCrit ? 3 : 1;
    else if (c.kind === 'rhythm' && onBeat(c, now)) {
      progress++;
      this.pop('♪ on beat!');
    }
    if (progress === c.progress) return;
    const next = { ...c, progress };
    this.challenge.set(next);
    if (c.goal > 0 && progress >= c.goal) this.endChallenge(next, 'won');
  }

  private endChallenge(c: Challenge, result: 'won' | 'lost'): void {
    if (c.result) return;
    this.challenge.set({ ...c, result });
    this.lastEventEnd = Date.now();
    if (result === 'won' && c.goal > 0) {
      const bucks = Math.round(
        ((c.kind === 'boss' ? 150 : 40) + c.n * (c.kind === 'boss' ? 1.5 : 0.4)) * POINT_SCALE,
      );
      this.update((s) => ({ ...s, bucks: s.bucks + bucks }));
      this.flash(
        c.kind === 'boss'
          ? `💥 Boss beaten! +${fmt(bucks)} Bun Bucks`
          : `✅ ${c.title} cleared! +${fmt(bucks)} Bun Bucks`,
      );
      this.quest('events');
      if (c.kind === 'boss') {
        this.quest('bosses');
        this.confetti.update((n) => n + 1);
      }
      this.dropCard(levelFor(this.saved().xp), c.kind === 'boss' ? 2 : 1);
    } else if (result === 'lost') {
      this.flash(
        c.kind === 'boss' ? '🏃 The boss got away… next time.' : `⌛ ${c.title}: so close!`,
      );
    }
    setTimeout(
      () => this.challenge.update((x) => (x === null || x.startedAt === c.startedAt ? null : x)),
      1800,
    );
  }

  /** Open mystery box i (0–2). */
  openBox(i: number, random = Math.random): void {
    const c = this.challenge();
    if (!c || c.kind !== 'mystery' || c.result) return;
    const prize = boxPrize(random);
    const level = levelFor(this.saved().xp);
    void i;
    switch (prize) {
      case 'bucks': {
        const b = (100 + level.n) * POINT_SCALE;
        this.update((s) => ({ ...s, bucks: s.bucks + b }));
        this.flash(`🎁 ${b} Bun Bucks!`);
        break;
      }
      case 'card':
        this.dropCard(level, 1);
        break;
      case 'fever':
        this.startFever(Date.now());
        this.call.set({ id: Date.now(), text: 'FEVER!' });
        break;
      case 'rain':
        for (let k = 0; k < 4; k++) setTimeout(() => this.spawnGolden(), 200 + k * 1000);
        this.flash('🎁 Golden rain!');
        break;
      case 'pickle':
        this.flash('🎁 …a single pickle. 🥒');
    }
    this.challenge.set({ ...c, progress: 1, result: 'won' });
    this.quest('events');
    this.lastEventEnd = Date.now();
    setTimeout(() => this.challenge.update((x) => (x?.startedAt === c.startedAt ? null : x)), 1200);
  }

  /** A reference card for this stage (rarer from events and bosses). */
  dropCard(level: Level, boost: 0 | 1 | 2 = 0, random = Math.random): CardDrop {
    const rarity = rollRarity(random, boost);
    const shiny = rollShiny(random);
    const work = level.ref.work;
    const had = this.saved().cards[work];
    const better = !had || RARITY_ORDER.indexOf(rarity) > RARITY_ORDER.indexOf(had.rarity);
    const bucks = had ? RARITY_VALUE[rarity] : 0;
    this.update((s) => ({
      ...s,
      bucks: s.bucks + bucks,
      cards: {
        ...s.cards,
        [work]: {
          count: (had?.count ?? 0) + 1,
          rarity: better ? rarity : had!.rarity,
          shiny: (had?.shiny ?? false) || shiny,
        },
      },
    }));
    const drop: CardDrop = {
      id: ++this.dropId,
      work,
      note: level.ref.note,
      motif: level.motif || '🍔',
      rarity,
      shiny,
      duplicate: !!had,
      bucks,
    };
    this.cardDrop.set(drop);
    this.quest('cards');
    if (rarity === 'legendary' || shiny) this.confetti.update((n) => n + 1);
    setTimeout(() => this.cardDrop.update((d) => (d?.id === drop.id ? null : d)), 2600);
    logReference(`Card: ${work} (${shiny ? 'shiny ' : ''}${rarity})`, level.ref.note, level.ref);
    return drop;
  }

  // ---------- quests and card packs ----------

  /** Count towards quests of this kind (or set the best value, for combos). */
  private quest(kind: QuestKind, amount = 1, best = false): void {
    const qs = this.saved().quests;
    if (!qs.some((q) => q.kind === kind)) return;
    const done: Quest[] = [];
    const next = qs.map((q) => {
      if (q.kind !== kind) return q;
      const progress = best ? Math.max(q.progress, amount) : q.progress + amount;
      const u = { ...q, progress: Math.min(q.goal, progress) };
      if (u.progress >= q.goal) done.push(u);
      return u;
    });
    this.update((s) => ({ ...s, quests: next.filter((q) => q.progress < q.goal) }));
    for (const q of done) {
      const bucks = questReward(q, this.level().n);
      this.update((s) => ({ ...s, bucks: s.bucks + bucks }));
      this.flash(`📜 Quest done: ${questText(q)}! +${fmt(bucks)} Bun Bucks`);
      this.confetti.update((n) => n + 1);
      if (Math.random() < 0.3) setTimeout(() => this.dropCard(this.level(), 1), 900);
    }
    if (done.length) this.fillQuests();
  }

  /** Keep three quests on the go. */
  fillQuests(random = Math.random): void {
    if (!this.playing()) return;
    const s = this.saved();
    if (s.quests.length >= 3) return;
    const quests = [...s.quests];
    let seq = s.questSeq;
    while (quests.length < 3)
      quests.push(
        newQuest(
          ++seq,
          this.level().n,
          quests.map((q) => q.kind),
          random,
        ),
      );
    this.update((x) => ({ ...x, quests, questSeq: seq }));
  }

  readonly packCost = PACK_COST;

  /** Buy a card pack: three cards, flipping in one after another. */
  buyPack(): boolean {
    if (this.bucks() < PACK_COST) return false;
    this.update((s) => ({ ...s, bucks: s.bucks - PACK_COST }));
    const top = this.level().n;
    for (let k = 0; k < PACK_SIZE; k++)
      setTimeout(() => {
        const n = 6 + Math.floor(Math.random() * Math.max(1, top - 5));
        this.dropCard(LEVELS[Math.min(LEVELS.length, n) - 1]!, k === PACK_SIZE - 1 ? 1 : 0);
      }, k * 1100);
    return true;
  }

  /** The combo dropped: the run's score may be a new best. */
  private endRun(): void {
    const combo = this.combo();
    if (combo >= 10) {
      // the burger tower topples
      this.toppled.set({ id: Date.now(), height: Math.min(60, combo) });
      if (combo > this.saved().towerBest) this.update((s) => ({ ...s, towerBest: combo }));
      setTimeout(() => this.toppled.set(null), 1200);
    }
    const run = this.score();
    if (run > this.best()) {
      this.update((s) => ({ ...s, best: run }));
      if (run >= 20) this.flash(`New high score: ${run.toLocaleString('en')}!`);
    }
    this.score.set(0);
    this.combo.set(0);
  }

  /** A new stage: announce it (a big banner for milestones) and go there. */
  private reachLevel(level: Level, from = level.n - 1): void {
    this.update((s) => ({ ...s, scene: level.id }));
    this.levelUp.set(level);
    const ms = level.big ? 3600 : 1400;
    setTimeout(() => this.levelUp.update((l) => (l === level ? null : l)), ms);
    // The story moves on after the banner (a chapter on any stage passed on the way).
    for (let n = from + 1; n <= level.n; n++) this.queueChapter(chapterForLevel(n), ms + 200);
    if (level.n > from) {
      this.quest('stages', level.n - from);
      this.moments.push(...crewMoments(from, level.n, this.horror() === 'on'));
      this.showMoment();
      setTimeout(() => this.maybeEvent(level, Date.now()), ms + 300);
      if (level.n > 5 && !this.cardDrop() && Math.random() < CARD_CHANCE)
        setTimeout(() => this.dropCard(level), 500);
    }
    logReference(
      `Stage ${level.n}: ${level.name} (${zodiac(level.n).label} · art: ${ART_NAMES[level.art]} · music: ${GENRE_NAMES[level.genre]})`,
      level.tagline,
      level.ref,
    );
  }

  /** Opens a chapter now, or after the level-up banner. */
  private queueChapter(c: Chapter | undefined, delay = 0): void {
    if (!c || this.saved().chapters.includes(c.id)) return;
    // Kept light: the dark chapters never come.
    if (c.act >= 3 && this.horror() === 'off') return;
    if (!this.pending.includes(c)) this.pending.push(c);
    setTimeout(() => this.openPending(), delay);
  }

  /** Chapters waiting their turn (stages fly by; none is lost while another is open). */
  private readonly pending: Chapter[] = [];

  private openPending(): void {
    if (this.chapter() || !this.playing()) return;
    const c = this.pending.shift();
    if (!c || this.saved().chapters.includes(c.id)) return;
    if (c.act >= 3 && this.horror() === 'off') return this.openPending();
    this.chapter.set(c);
  }

  /** Replays a chapter already seen (from the shop's Story list). */
  openChapter(id: string): void {
    const c = CHAPTERS.find((x) => x.id === id);
    if (c && this.saved().chapters.includes(id)) this.chapter.set(c);
  }

  /** The chapter was read (or skipped). */
  finishChapter(): void {
    const c = this.chapter();
    if (!c) return;
    this.chapter.set(null);
    this.continued.set(c.n);
    setTimeout(() => this.continued.update((n) => (n === c.n ? 0 : n)), 2600);
    if (!this.saved().chapters.includes(c.id))
      this.update((s) => ({ ...s, chapters: [...s.chapters, c.id] }));
    if (this.pending.length) setTimeout(() => this.openPending(), 600);
    logReference(`Story: chapter ${c.n}`, c.title, {
      work: 'an original story',
      note: 'in the form of RAIN CODE (mystery labyrinths, a partner from the other side) and Danganronpa (class trials, truth bullets), with an unreliable narrator from milk inside a bag of milk; original characters, no spoilers',
    });
  }

  /** The content note's answer, before the story turns dark. */
  setHorror(choice: 'on' | 'off'): void {
    this.update((s) => ({ ...s, horror: choice }));
    if (choice === 'off') this.chapter.set(null);
  }

  /** "Wake up": back to burgers (the dark chapters stay readable in the shop). */
  wakeUp(): void {
    this.setHorror('off');
    this.flash('You wake up. It was just a dream. Burgers are just burgers. 🍔');
  }

  /** Go to any unlocked level's scene. */
  goTo(id: string): boolean {
    const level = levelById(id);
    if (!level || level.unlockAt > this.xp()) return false;
    this.update((s) => ({ ...s, scene: id }));
    logReference(`Stage ${level.n}: ${level.name}`, level.pov, level.ref);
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
    this.quest('golden');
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
