import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injectable,
  inject,
  signal,
} from '@angular/core';
import { Recent } from '../karma';
import { LINE_REFS, WIDGET_REFS, logReference } from '../references';
import { ENCOUNTERS, Encounter, pickEncounter } from './encounters';
import { Mascot } from './mascot';
import { SKILLS, achievementFor, medalFor, nextLine, MEDAL_WINDOW } from './lines';

/** A meeting in progress: who, which line, and what's happening. */
export interface Meeting {
  id: number;
  encounter: Encounter;
  phase: 'in' | 'talk' | 'clash' | 'result' | 'out';
  /** Index of the line being said (in the talk phase). */
  line: number;
}

const WALK_MS = 1200;
const LINE_MS = 2400;
const CLASH_MS = 1200;
const RESULT_MS = 1800;

export type ToastKind = 'achievement' | 'medal' | 'skill';
export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  detail?: string | undefined;
}

const KEY = 'burger.hud';
const COUNT = 'burger.count';
const TOAST_MS = 3800;
/** How often the mascot pipes up on its own. */
const CHATTER_MS = 45000;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* not remembered, fine */
  }
}

/**
 * The widgets around the screen: Xbox-style achievement toasts, Halo-style medals
 * for quick presses, Elder Scrolls-style skill-ups and the corner mascot's lines.
 * On by default; switched off from the side menu.
 */
@Injectable({ providedIn: 'root' })
export class Hud {
  readonly enabled = signal(read(KEY) !== 'off');
  readonly toasts = signal<Toast[]>([]);
  readonly line = signal<string | null>(null);
  /** Bumped on every press, so the mascot can react. */
  readonly pokes = signal(0);
  /** Two mascots meeting on screen, if any. */
  readonly meeting = signal<Meeting | null>(null);
  private readonly recentEncounters = new Recent('burger.recent.encounters', 8);
  private meetTimer: ReturnType<typeof setTimeout> | null = null;
  private meetId = 0;

  private count = Number(read(COUNT)) || 0;
  private streak = 0;
  private lastPress = 0;
  private readonly recentLines = new Recent('burger.recent.lines', 14);
  private nextId = 0;
  private lineTimer: ReturnType<typeof setTimeout> | null = null;

  toggle(): void {
    const on = !this.enabled();
    this.enabled.set(on);
    write(KEY, on ? 'on' : 'off');
    if (!on) {
      this.toasts.set([]);
      this.line.set(null);
      this.endMeeting();
    }
  }

  /** "Consume Another" was pressed. */
  consumed(now: number = Date.now()): void {
    this.count++;
    write(COUNT, String(this.count));
    this.streak = now - this.lastPress <= MEDAL_WINDOW ? this.streak + 1 : 1;
    this.lastPress = now;
    if (!this.enabled()) return;
    this.pokes.update((n) => n + 1);

    const medal = medalFor(this.streak);
    if (medal) this.toast('medal', medal);
    const a = achievementFor(this.count);
    if (a) this.toast('achievement', 'Achievement unlocked', `${a.points}G · ${a.name}`);
    else if (this.count % 4 === 0) {
      const skill = SKILLS[Math.floor(this.count / 4) % SKILLS.length] ?? SKILLS[0]!;
      this.toast('skill', `${skill} increased to ${14 + Math.floor(this.count / 4)}`);
    }
    const r = Math.random();
    if (r < 0.12) this.meet();
    else if (r < 0.37) this.say();
  }

  /** Two mascots walk on, chat or fight, and walk off. Ignored if a meeting is on. */
  meet(id?: string): void {
    if (!this.enabled() || this.meeting()) return;
    const encounter =
      ENCOUNTERS.find((e) => e.id === id) ?? pickEncounter(this.recentEncounters.list);
    this.recentEncounters.push(encounter.id);
    const names = encounter.cast.join(' & ');
    for (const ref of encounter.refs)
      logReference(`Mascots meet (${names}, ${encounter.kind})`, encounter.lines[0]![1], ref);
    const m: Meeting = { id: this.meetId++, encounter, phase: 'in', line: 0 };
    this.meeting.set(m);
    // walk in, say each line, (clash and a result for a fight), walk out
    const steps: [Partial<Meeting>, number][] = [[{}, WALK_MS]];
    encounter.lines.forEach((_, i) => steps.push([{ phase: 'talk', line: i }, LINE_MS]));
    if (encounter.kind === 'fight') {
      steps.push([{ phase: 'clash' }, CLASH_MS]);
      steps.push([{ phase: 'result' }, RESULT_MS]);
    }
    steps.push([{ phase: 'out' }, WALK_MS]);
    let i = 0;
    const next = () => {
      const step = steps[i++];
      if (!step) return this.endMeeting();
      this.meeting.update((cur) => (cur && cur.id === m.id ? { ...cur, ...step[0] } : cur));
      this.meetTimer = setTimeout(next, step[1]);
    };
    next();
  }

  private endMeeting(): void {
    if (this.meetTimer) clearTimeout(this.meetTimer);
    this.meetTimer = null;
    this.meeting.set(null);
  }

  /** The mascot says something (a new line each time). */
  say(): void {
    if (!this.enabled()) return;
    const line = nextLine(this.recentLines.list);
    this.recentLines.push(line);
    this.line.set(line);
    logReference('Mascot', line, LINE_REFS[line]);
    if (this.lineTimer) clearTimeout(this.lineTimer);
    this.lineTimer = setTimeout(() => this.line.set(null), 6000);
  }

  private toast(kind: ToastKind, title: string, detail?: string): void {
    const t: Toast = { id: this.nextId++, kind, title, detail };
    logReference(
      kind === 'medal' ? 'Medal' : kind === 'skill' ? 'Skill up' : 'Achievement',
      detail ?? title,
      WIDGET_REFS[kind],
    );
    // the latest medal replaces an older one; others stack (up to 3)
    this.toasts.update((list) =>
      [...list.filter((x) => kind !== 'medal' || x.kind !== 'medal'), t].slice(-3),
    );
    setTimeout(() => this.toasts.update((list) => list.filter((x) => x.id !== t.id)), TOAST_MS);
  }
}

/** The widget layer: toasts in the corners and the mascot bottom-right. */
@Component({
  selector: 'app-hud',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot],
  templateUrl: './hud.html',
  styleUrl: './hud.sass',
})
export class HudLayer {
  protected readonly hud = inject(Hud);

  constructor() {
    // Now and then a line; less often, two mascots meet.
    const chatter = setInterval(
      () => (Math.random() < 0.4 ? this.hud.meet() : this.hud.say()),
      CHATTER_MS,
    );
    const first = setTimeout(() => this.hud.say(), 12000);
    // Preview a meeting: add ?encounter=class-trial (or robot-vs-spartan, goblins-vs-slab…).
    const wanted = new URLSearchParams(location.search).get('encounter');
    const preview = wanted ? setTimeout(() => this.hud.meet(wanted), 600) : null;
    inject(DestroyRef).onDestroy(() => {
      clearInterval(chatter);
      clearTimeout(first);
      if (preview) clearTimeout(preview);
    });
  }
}
