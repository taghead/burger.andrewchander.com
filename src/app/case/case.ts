/**
 * After the button game: the detective game. "The Case of the Endless Shift", played in
 * a 3D rain-soaked street, in the spirit of Master Detective Archives: RAIN CODE's loop
 * (investigate with a partner from the other side, collect keys to the truth, then walk
 * the Mystery Labyrinth: reasoning duels, riddles, a final deduction). All original
 * writing; no RAIN CODE story, characters or art. Pure data and rules here.
 */
import { Line, Speaker } from '../game/story';

export interface ClueKey {
  id: string;
  name: string;
  /** What you learn. */
  text: string;
  icon: string;
}

export const KEYS: Record<string, ClueKey> = {
  timecards: {
    id: 'timecards',
    name: 'Time cards',
    icon: '🕒',
    text: 'Every card is stamped 3:33, in. None are stamped out.',
  },
  uniform: {
    id: 'uniform',
    name: 'Warm uniform',
    icon: '👕',
    text: 'Tomas’s uniform hangs behind the freezer. It is still warm.',
  },
  badge: {
    id: 'badge',
    name: 'Staff badge',
    icon: '🪪',
    text: 'Tomas’s badge, in a puddle in the car park, face up.',
  },
  door: {
    id: 'door',
    name: 'Welded back door',
    icon: '🚪',
    text: 'The back door is welded shut from the inside. Nobody walked out of it.',
  },
  button: {
    id: 'button',
    name: 'Warm button',
    icon: '🔴',
    text: 'The Consume button is warm, as if someone has always just pressed it.',
  },
  roster: {
    id: 'roster',
    name: 'The roster',
    icon: '📋',
    text: 'The night shift on the roster has a start time and no end time.',
  },
  call: {
    id: 'call',
    name: 'The 3:33 call',
    icon: '📞',
    text: 'Mira’s brother called her at 3:33: “I can’t stop pressing.”',
  },
  bus: {
    id: 'bus',
    name: 'The last bus',
    icon: '🚌',
    text: 'The last bus has been “arriving” for years. (Probably nothing.)',
  },
};

export type Place =
  'counter' | 'freezer' | 'office' | 'alley' | 'carpark' | 'busstop' | 'mira' | 'buddy' | 'manager';

export interface Spot {
  id: Place;
  name: string;
  /** Street position (x, z); the camera looks along −z. */
  at: [number, number];
  /** A person to question (a sprite), or a place to examine (a glow). */
  person?: Speaker;
  icon: string;
  /** What looking or talking shows (novel lines), and the key it gives. */
  lines: readonly Line[];
  gives?: string;
}

export const SPOTS: readonly Spot[] = [
  {
    id: 'counter',
    name: 'The counter',
    at: [-2.6, -9],
    icon: '🔴',
    gives: 'button',
    lines: [
      {
        who: 'narrator',
        text: 'The restaurant is empty. The Consume button glows on the counter.',
      },
      { who: 'you', text: 'It’s warm. Nobody’s here, and it’s warm.' },
      { who: 'ketch', text: 'Keep that. A warm button is a used button.' },
    ],
  },
  {
    id: 'freezer',
    name: 'Behind the freezer',
    at: [-2.8, -14],
    icon: '❄️',
    gives: 'uniform',
    lines: [
      {
        who: 'narrator',
        text: 'A row of hooks behind the freezer. Uniforms, each with a name tag.',
      },
      {
        who: 'narrator',
        text: 'TOMAS. The fabric is warm, like someone just took it off. Or never did.',
      },
      { who: 'ketch', text: 'Clothes don’t stay warm by themselves, Cook.' },
    ],
  },
  {
    id: 'office',
    name: 'The manager’s office',
    at: [2.7, -18],
    icon: '🗄️',
    gives: 'timecards',
    lines: [
      { who: 'narrator', text: 'A drawer of time cards. You flip through them.' },
      { who: 'narrator', text: '3:33, in. 3:33, in. 3:33, in. Not one card says “out”.' },
      { who: 'ketch', text: 'A shift that starts and never ends. Write that down.' },
    ],
  },
  {
    id: 'alley',
    name: 'The back alley',
    at: [-3.1, -25],
    icon: '🚪',
    gives: 'door',
    lines: [
      {
        who: 'narrator',
        text: 'The restaurant’s back door. Thick welds run along its edge, old and rusted.',
      },
      { who: 'you', text: 'Welded shut. From the inside.' },
      { who: 'ketch', text: 'So whoever says they “walked out the back”… is lying.' },
    ],
  },
  {
    id: 'carpark',
    name: 'The car park',
    at: [2.2, -32],
    icon: '🅿️',
    gives: 'badge',
    lines: [
      {
        who: 'narrator',
        text: 'Rain drums on empty parking spaces. Something glints in a puddle.',
      },
      { who: 'narrator', text: 'A staff badge: TOMAS, NIGHT SHIFT. The photo is smiling.' },
      { who: 'ketch', text: 'He dropped it on the way in. Not the way out.' },
    ],
  },
  {
    id: 'busstop',
    name: 'The bus stop',
    at: [3, -5],
    icon: '🚏',
    gives: 'bus',
    lines: [
      {
        who: 'narrator',
        text: 'The timetable says the last bus is “arriving”. The ink is years old.',
      },
      { who: 'ketch', text: 'Not everything is a clue. But you can keep it if you like.' },
    ],
  },
  {
    id: 'mira',
    name: 'Mira',
    at: [1.6, -11],
    person: 'mira',
    icon: '🕵️',
    gives: 'call',
    lines: [
      { who: 'mira', text: 'You came. Good. I didn’t think anyone would come out in this rain.' },
      {
        who: 'mira',
        text: 'He called me. 3:33 in the morning. He said, “I can’t stop pressing.” Then nothing.',
      },
      { who: 'you', text: 'I’ll find him, Mira. I promise.' },
      { who: 'mira', text: 'Don’t promise. Detect.' },
    ],
  },
  {
    id: 'buddy',
    name: 'Buddy',
    at: [-1.4, -6],
    person: 'buddy',
    icon: '🍔',
    lines: [
      {
        who: 'buddy',
        text: 'Detective? Here? Oh, there’s no mystery! Everyone clocked out on time!',
      },
      { who: 'buddy', text: 'Nobody’s missing. Nobody’s ever missing. That’s company policy!' },
      { who: 'ketch', text: 'Remember that. People repeat the lies they were told to say.' },
    ],
  },
  {
    id: 'manager',
    name: 'The Manager',
    at: [1.2, -22],
    person: 'manager',
    icon: '📺',
    gives: 'roster',
    lines: [
      { who: 'manager', text: 'Tomas? He quit. Walked out the back door. Happens all the time.' },
      {
        who: 'manager',
        text: 'The roster? Take it. Everything is in order. Everything is always in order.',
      },
      {
        who: 'ketch',
        text: 'He gave you the roster without reading it. He doesn’t know what’s on it either.',
      },
    ],
  },
];

/** Keys needed before Ketch opens the Mystery Labyrinth. */
export const KEYS_TO_ENTER = 6;

export type Step =
  | {
      kind: 'duel';
      id: string;
      who: Speaker;
      statements: { who: Speaker; text: string; weak?: string }[];
      answer: string;
      win: Line[];
    }
  | { kind: 'riddle'; id: string; question: string; options: string[]; answer: string; win: string }
  | { kind: 'deduction'; id: string };

/** The Mystery Labyrinth, door by door. */
export const LABYRINTH: readonly Step[] = [
  {
    kind: 'duel',
    id: 'duel-manager',
    who: 'manager',
    statements: [
      { who: 'manager', text: 'I keep this place running. Every shift ends on time.' },
      {
        who: 'manager',
        text: 'Tomas quit. He walked out the back door, like they all do.',
        weak: 'walked out the back door',
      },
    ],
    answer: 'door',
    win: [
      {
        who: 'you',
        text: 'No, that’s wrong! The back door is welded shut from the inside. Nobody walks out of it.',
      },
      { who: 'manager', text: '…Then where do they go? I… I just read what the roster says.' },
    ],
  },
  {
    kind: 'riddle',
    id: 'riddle-doors',
    question:
      'Ketch: “Two doors. One says CLOCKED OUT, one says CLOCKED IN. Which one did Tomas take?”',
    options: ['CLOCKED OUT', 'CLOCKED IN'],
    answer: 'CLOCKED IN',
    win: 'The time cards never say “out”. You step through CLOCKED IN.',
  },
  {
    kind: 'duel',
    id: 'duel-buddy',
    who: 'buddy',
    statements: [
      {
        who: 'buddy',
        text: 'Nobody is missing! Everyone clocked out on time!',
        weak: 'clocked out on time',
      },
      { who: 'buddy', text: 'It’s company policy to be happy!' },
    ],
    answer: 'timecards',
    win: [
      {
        who: 'you',
        text: 'I’ll shoot that down! Every card is stamped 3:33, in. Nobody here has ever clocked out.',
      },
      { who: 'buddy', text: 'Oh. Oh no. Then… then am I still on shift too?' },
    ],
  },
  {
    kind: 'riddle',
    id: 'riddle-machine',
    question: 'Ketch: “What keeps the machine running all night?”',
    options: ['The electricity', 'The manager', 'Someone pressing the button'],
    answer: 'Someone pressing the button',
    win: 'The button is warm because someone is always pressing it.',
  },
  {
    kind: 'duel',
    id: 'duel-shift',
    who: 'robes',
    statements: [
      { who: 'robes', text: 'We count. We do not press. No one presses anything.' },
      {
        who: 'robes',
        text: 'The machine runs by itself, as it always has.',
        weak: 'runs by itself',
      },
    ],
    answer: 'button',
    win: [
      {
        who: 'you',
        text: 'That’s a lie! The button is warm. It runs because someone keeps pressing it.',
      },
      { who: 'robes', text: 'Someone. Yes. Someone always does.' },
    ],
  },
  { kind: 'deduction', id: 'deduction' },
];

/** The final deduction: put what happened in order. */
export const DEDUCTION = [
  'Tomas starts the night shift and drops his badge in the car park on the way in.',
  'He clocks in at 3:33. The roster gives the shift no end.',
  'He calls Mira: “I can’t stop pressing.” His uniform stays warm on its hook.',
  'Someone has to keep the button warm. The day cook takes his place: you.',
] as const;

export const ENDING: readonly Line[] = [
  { who: 'ketch', text: 'Say it, detective. Who’s been running the machine?' },
  {
    who: 'you',
    text: 'All of us. Tomas, Buddy, the manager, the night shift. And me, every time I pressed.',
  },
  { who: 'you', text: 'Nobody vanished. They’re all still here, on a shift that never ends.' },
  { who: 'mira', text: 'Then let’s end it. Together.' },
  { who: 'narrator', text: 'For the first time in a thousand stages, nobody touches the button.' },
  {
    who: 'narrator',
    text: 'Down the corridor, a door you never noticed says OUT. Tomas is standing in it, blinking at the rain.',
  },
  { who: 'ketch', text: 'Case closed, partner.' },
];

export type Phase = 'investigate' | 'labyrinth' | 'solved';

export interface CaseSave {
  phase: Phase;
  keys: string[];
  /** Spots already looked at or people talked to. */
  seen: Place[];
  /** Labyrinth steps passed. */
  step: number;
  stamina: number;
}

export const FRESH_CASE: CaseSave = {
  phase: 'investigate',
  keys: [],
  seen: [],
  step: 0,
  stamina: 3,
};
export const MAX_STAMINA = 3;

/** Examine a spot: mark it seen, take its key. */
export function examine(s: CaseSave, spot: Spot): CaseSave {
  const keys = spot.gives && !s.keys.includes(spot.gives) ? [...s.keys, spot.gives] : s.keys;
  const seen = s.seen.includes(spot.id) ? s.seen : [...s.seen, spot.id];
  return { ...s, keys, seen };
}

export function canEnter(s: CaseSave): boolean {
  return s.phase === 'investigate' && s.keys.length >= KEYS_TO_ENTER;
}

/** A wrong answer costs stamina; at none, back to the start of this step, restored. */
export function stumble(s: CaseSave): { save: CaseSave; collapsed: boolean } {
  const stamina = s.stamina - 1;
  if (stamina > 0) return { save: { ...s, stamina }, collapsed: false };
  return { save: { ...s, stamina: MAX_STAMINA }, collapsed: true };
}

export function advance(s: CaseSave): CaseSave {
  const step = s.step + 1;
  return step >= LABYRINTH.length ? { ...s, step, phase: 'solved' } : { ...s, step };
}

/** Is this order of deduction panels right? */
export function deductionRight(order: readonly number[]): boolean {
  return order.length === DEDUCTION.length && order.every((v, i) => v === i);
}

/** Spots within reach of a position (nearest first). */
export function nearby(x: number, z: number, reach = 1.8): Spot[] {
  return SPOTS.map((s) => ({ s, d: Math.hypot(s.at[0] - x, s.at[1] - z) }))
    .filter((v) => v.d <= reach)
    .sort((a, b) => a.d - b.d)
    .map((v) => v.s);
}
