import { RecentPicks, fresh } from '../karma';

/**
 * Words for the on-screen widgets: achievements, rapid-press medals and the corner
 * mascot's lines. Nods to games, anime, manhwa and manga, all at premise level (no
 * spoilers) and all burger-themed. Nothing here is a real character's line verbatim.
 */

/** Unlocked after this many burgers consumed (counted per browser). */
export const ACHIEVEMENTS: readonly { at: number; name: string; points: number }[] = [
  { at: 1, name: 'First Bite', points: 5 },
  { at: 5, name: 'Regular', points: 10 },
  { at: 10, name: 'Burger Connoisseur', points: 20 },
  { at: 25, name: 'Patty Wagon', points: 30 },
  { at: 50, name: 'Ascended Griller', points: 50 },
  { at: 100, name: 'Legendary Appetite', points: 100 },
  { at: 250, name: 'Final Boss of Burgers', points: 250 },
];

export function achievementFor(count: number) {
  return ACHIEVEMENTS.find((a) => a.at === count) ?? null;
}

/** Medals for pressing "Consume Another" again quickly (each press within MEDAL_WINDOW). */
export const MEDALS = [
  'Double Bite',
  'Triple Bite',
  'Overbite',
  'Bitetacular',
  'Bitetrocity',
  'Bitimanjaro',
];
export const MEDAL_WINDOW = 4000;

/** The medal for a streak of `n` quick presses (2 or more), if any. */
export function medalFor(n: number): string | null {
  if (n < 2) return null;
  return MEDALS[Math.min(n - 2, MEDALS.length - 1)] ?? null;
}

/** The skill that goes up, Elder Scrolls style, every few burgers. */
export const SKILLS = [
  'Grilling',
  'Bun Smithing',
  'Sauce Alchemy',
  'Light Snacking',
  'Heavy Snacking',
];

/** What the corner mascot says now and then. */
export const MASCOT_LINES: readonly string[] = [
  // games
  "It's dangerous to grill alone. Take this! 🍔",
  'I used to eat salad. Then I took a burger to the knee.',
  'Wake up, Spartan. Lunch is ready.',
  'The burger is a lie. (It is not. Eat it.)',
  'Thank you! But your burger is in another castle.',
  'Burger? BURGER?! BURGEERRRR!',
  'War never changes. Burgers do.',
  'Try bun, but hole.',
  'Let the class trial begin! Who ate the pickles?',
  'Did you hear footsteps in the kitchen just now…?',
  'Tear the bun into pieces. Everyone keeps one. Forever.',
  'Hey! Watch! 🍔',
  // anime, manhwa and manga
  'Get in the burger.',
  'That spatula is too big to be called a spatula.',
  '[System] Daily quest: 1 burger. Penalty: none, just eat.',
  "I've regressed 1,042 times and the burger is still good.",
  'One press. Done. Kind of boring, honestly.',
  'Nanomachines, sauce.',
  'Our sect is broke, but our buns bloom.',
  'Checked for goblins. Twice.',
  'So I’m a burger. So what?',
  'Burgers! Burgers are great! 🍔',
];

/** The next line: one that hasn't been said lately. */
export function nextLine(recent: RecentPicks, random: () => number = Math.random): string {
  return fresh(MASCOT_LINES, recent, (l) => l, random) ?? MASCOT_LINES[0]!;
}
