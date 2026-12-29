/**
 * Friends made along the way. Each joins at a stage, and the bond grows in threes (3, 33,
 * 111, 333 and 666 stages together); every heart unlocks a memory. With the dark chapters
 * chosen, some are "reassigned to the night shift" (never shown, only an empty spot and a
 * note), and they're found again at the end. Original characters.
 */
export interface Friend {
  id: string;
  name: string;
  /** Drawn as this emoji with a little face. */
  face: string;
  who: string;
  joins: number;
  hello: string;
  /** One memory per heart (five). */
  memories: readonly [string, string, string, string, string];
  /** Reassigned (dark chapters only) on reaching this stage. */
  leaves?: number;
  goodbye?: string;
}

export const BOND_STEPS = [3, 33, 111, 333, 666] as const;

export const FRIENDS: readonly Friend[] = [
  {
    id: 'pip',
    name: 'Pip',
    face: '🍟',
    who: 'a fry from the bottom of the bag who believes in you a little too much',
    joins: 2,
    hello: 'Hi! I’m Pip! I was at the bottom of the bag and you found me! That makes us friends!',
    memories: [
      'Pip cheered so hard at your first combo that it fell over.',
      'You shared your break with Pip. It talked about the bag the whole time. You didn’t mind.',
      'Pip made you a badge out of a ketchup packet: “Best Cook”. You still wear it.',
      'On a slow night, Pip asked if fries go anywhere after the shift. You said “home”. It smiled.',
      'Pip fell asleep on the counter. You moved it somewhere warm and kept pressing quietly.',
    ],
    leaves: 333,
    goodbye:
      'Pip’s spot by the button is empty. A note in crayon: “Night shift! Back soon!! Keep pressing for me!”',
  },
  {
    id: 'mira',
    name: 'Mira',
    face: '🕵️',
    who: 'a girl looking for her brother, and the first real detective you’ve met',
    joins: 2,
    hello: 'You work here? Then you can help me. Don’t worry. I’ll do the hard parts.',
    memories: [
      'Mira bought you a coffee from the vending machine. “For the investigation.”',
      'Mira showed you her brother’s photo. He has the same tired smile you do.',
      'You and Mira sat on the curb and watched the drive-thru lights. Neither of you said much.',
      'Mira laughed, properly laughed, at one of your bad puns. She looked surprised at herself.',
      'Mira said “partner” and didn’t correct herself.',
    ],
  },
  {
    id: 'nori',
    name: 'Nori',
    face: '🍙',
    who: 'a shy rice ball who codes at 3 a.m. and leaves you tiny notes',
    joins: 12,
    hello: '…oh. Hi. I fixed the order screen. You don’t have to say thank you. (You can, though.)',
    memories: [
      'Nori left a sticky note on your screen: “you’re doing ok :)”.',
      'Nori made you a playlist called “songs for pressing buttons to”. It’s very good.',
      'Nori admitted it was scared of the dark. You left your screen on for it.',
      'Nori said you’re the first person who never asked it to be faster.',
      'Nori wrote a tiny program that says your name every time you clock in.',
    ],
    leaves: 999,
    goodbye:
      'Nori’s monitor is still on. The program still says your name. Nori is on the night shift now.',
  },
  {
    id: 'ketch',
    name: 'Ketch',
    face: '💨',
    who: 'your partner from the smoke over the grill (only you can see it)',
    joins: 33,
    hello: 'You can see me now? Took you long enough, Cook.',
    memories: [
      'Ketch admitted it has watched every one of your shifts. It says you hum when you think.',
      'Ketch tried to pat your head. Its hand went straight through. It tried again anyway.',
      'Ketch told you its name was the first thing anyone ever called it. You were the anyone.',
      'Ketch said it doesn’t remember being a person. It said that’s fine, if you remember for it.',
      'Ketch said: “Whatever happens, you were a good partner.”',
    ],
  },
  {
    id: 'sesame',
    name: 'Sesame',
    face: '🌰',
    who: 'a seed who fell off a bun and wants to see the whole world',
    joins: 40,
    hello: 'I fell off a bun! Now I get to go EVERYWHERE! Where are we going?',
    memories: [
      'Sesame asked what the sea looks like. You described it for half an hour.',
      'Sesame named every stage you passed together, in a tiny notebook.',
      'Sesame said the drive home is its favourite place in the whole world.',
      'Sesame’s notebook is almost full. It’s only written about you.',
      'Sesame said: “I wanted to see everything. Turns out I just wanted company.”',
    ],
    leaves: 666,
    goodbye:
      'Sesame’s notebook is on your counter. The last page says “night shift. don’t worry. tell me about the sea later.”',
  },
  {
    id: 'tomas',
    name: 'Tomas',
    face: '🧑‍🍳',
    who: 'a night-shift cook nobody remembers hiring, with very warm hands',
    joins: 111,
    hello:
      'Hey. You’re the day cook? Mira’s… no. Never mind. Want to see a trick with the spatula?',
    memories: [
      'Tomas taught you to flip two patties at once. You both dropped one.',
      'Tomas said his sister is the stubborn one in the family. He sounded proud.',
      'Tomas asked what day it was. When you told him, he went quiet.',
      'Tomas said the button is warm because people care about their work. He didn’t look sure.',
      'Tomas gave you his name tag “for safekeeping”. You haven’t found a safe place yet.',
    ],
  },
];

export interface FriendState {
  friend: Friend;
  /** Hearts 0–5. */
  hearts: number;
  away: boolean;
}

/** Hearts after this many stages together (thresholds in threes). */
export function hearts(together: number): number {
  return BOND_STEPS.filter((s) => together >= s).length;
}

/** Everyone met by stage n, their hearts, and who's been reassigned (dark chapters only). */
export function crew(n: number, dark: boolean): FriendState[] {
  return FRIENDS.filter((f) => n >= f.joins).map((friend) => ({
    friend,
    hearts: hearts(n - friend.joins),
    away: dark && friend.leaves !== undefined && n >= friend.leaves,
  }));
}

export type FriendMoment =
  | { kind: 'join'; friend: Friend; text: string }
  | { kind: 'heart'; friend: Friend; text: string; hearts: number }
  | { kind: 'away'; friend: Friend; text: string };

/** What happened to the crew going from stage a to stage b (a < b). */
export function crewMoments(a: number, b: number, dark: boolean): FriendMoment[] {
  const out: FriendMoment[] = [];
  for (const f of FRIENDS) {
    if (dark && f.leaves && a < f.leaves && b >= f.leaves)
      out.push({ kind: 'away', friend: f, text: f.goodbye ?? '' });
    else if (dark && f.leaves && a >= f.leaves) continue;
    else if (a < f.joins && b >= f.joins) out.push({ kind: 'join', friend: f, text: f.hello });
    else if (b >= f.joins) {
      const h0 = hearts(a - f.joins);
      const h1 = hearts(b - f.joins);
      if (h1 > h0) out.push({ kind: 'heart', friend: f, text: f.memories[h1 - 1]!, hearts: h1 });
    }
  }
  return out;
}
