import { RecentPicks, fresh } from '../karma';
import { Reference } from '../references';
import { MascotKind } from './mascot';

/**
 * When two mascots meet: a short scripted chat or fight. Every line is a parody nod
 * (premise-level, no spoilers), all burger-themed. `who` is 0 for the mascot on the
 * left, 1 for the one on the right.
 */
export interface Encounter {
  id: string;
  cast: readonly [MascotKind, MascotKind];
  kind: 'chat' | 'fight';
  lines: readonly (readonly [who: 0 | 1, text: string])[];
  /** How a fight ends (shown big in the middle). */
  result?: string;
  refs: readonly Reference[];
}

const r = (work: string, note: string): Reference => ({ work, note });

export const ENCOUNTERS: readonly Encounter[] = [
  {
    id: 'robot-vs-spartan',
    cast: ['mage', 'visor'],
    kind: 'chat',
    lines: [
      [0, 'Get in the burger.'],
      [1, 'Finish the fight first.'],
      [0, 'Sync ratio says: lunch.'],
      [1, '…Fine. Shields recharge faster when fed.'],
    ],
    refs: [
      r('Neon Genesis Evangelion', '"get in the robot", sync ratios'),
      r('Halo', '"finish the fight", recharging shields'),
    ],
  },
  {
    id: 'goblins-vs-slab',
    cast: ['knight', 'sword'],
    kind: 'fight',
    lines: [
      [0, 'Are you a goblin?'],
      [1, 'Do I LOOK like a goblin?'],
      [0, 'Helmet stays on. Checking anyway.'],
    ],
    result: 'DRAW · BOTH TOO STUBBORN',
    refs: [
      r('Goblin Slayer', 'only goblins, helmet always on'),
      r('Berserk', 'the Black Swordsman’s slab of a sword'),
    ],
  },
  {
    id: 'class-trial',
    cast: ['ghost', 'buddy'],
    kind: 'fight',
    lines: [
      [0, 'Class trial! Who ate the pickles?'],
      [1, 'It was the bun!'],
      [0, 'No, that’s wrong! I’ll shoot that bun down!'],
    ],
    result: 'TRUTH FRY · CASE CLOSED',
    refs: [r('Danganronpa', 'class trials, "No, that’s wrong!", truth bullets')],
  },
  {
    id: 'friendship-charm',
    cast: ['ghost', 'buddy'],
    kind: 'chat',
    lines: [
      [0, 'Want to do a friendship charm after school?'],
      [1, 'Do I have to tear my bun?'],
      [0, 'Everyone keeps a piece… forever.'],
      [1, '…I’ll pass. It’s getting dark.'],
    ],
    refs: [r('Corpse Party', 'the friendship charm with a paper doll')],
  },
  {
    id: 'knee-vs-medal',
    cast: ['knight', 'visor'],
    kind: 'fight',
    lines: [
      [1, 'Double Bite!'],
      [0, 'I used to fight like you…'],
      [0, '…then I took a fry to the knee.'],
    ],
    result: 'K.O. · SPARTAN WINS',
    refs: [
      r('Halo', 'multi-kill medals'),
      r('The Elder Scrolls V: Skyrim', 'the arrow to the knee'),
    ],
  },
  {
    id: 'murim-duel',
    cast: ['mage', 'sword'],
    kind: 'fight',
    lines: [
      [0, 'Plum Blossom Bun Technique!'],
      [1, 'Heavenly Demon… Drive-Thru!'],
      [0, 'Our sect is broke, but our buns bloom!'],
    ],
    result: 'DRAW · ROOF NEEDS REPAIRS',
    refs: [
      r('Return of the Blossoming Blade', 'the Mount Hua plum blossom sword, the broke sect'),
      r('Murim stories', 'the Heavenly Demon'),
    ],
  },
  {
    id: 'not-a-lie',
    cast: ['knight', 'mage'],
    kind: 'chat',
    lines: [
      [0, 'It’s dangerous to grill alone. Take this.'],
      [1, 'Is it cake?'],
      [0, 'It’s a burger.'],
      [1, 'Then it’s not a lie. Science approves.'],
    ],
    refs: [
      r('The Legend of Zelda', '"It’s dangerous to go alone"'),
      r('Portal', '"The cake is a lie"'),
    ],
  },
  {
    id: 'one-press',
    cast: ['buddy', 'sword'],
    kind: 'fight',
    lines: [
      [1, 'Face me, tiny burger!'],
      [0, 'OK. One press.'],
      [1, '…'],
    ],
    result: 'ONE PRESS · K.O. (KIND OF BORING)',
    refs: [r('One-Punch Man', 'one punch, done; too strong to be challenged')],
  },
  {
    id: 'try-bun',
    cast: ['visor', 'ghost'],
    kind: 'fight',
    lines: [
      [0, 'The message said “burger ahead”.'],
      [1, 'Try bun, but hole.'],
      [0, 'LIAR!'],
    ],
    result: 'YOU DIED · PATTY RESPAWNS',
    refs: [
      r(
        'Elden Ring and the Souls games',
        'messages from other players, "try finger, but hole", "You died"',
      ),
    ],
  },
  {
    id: 'daily-quest',
    cast: ['mage', 'buddy'],
    kind: 'chat',
    lines: [
      [0, '[System] Hidden quest: share a burger with a friend.'],
      [1, 'Didn’t we do this one already?'],
      [0, 'I regressed so we could do it again.'],
      [1, 'Worth it. Same burger, new you.'],
    ],
    refs: [
      r('Status-window manhwa (Murim Login, To Hell With the Status Window)', 'hidden quests'),
      r(
        'Regression manhwa (Absolute Regression, Eternally Regressing Knight)',
        'going back to do it again',
      ),
    ],
  },
  {
    id: 'castle',
    cast: ['visor', 'buddy'],
    kind: 'chat',
    lines: [
      [0, 'Wake up, Spartan. Lunch is ready.'],
      [1, 'Thank you! But your burger is in another castle.'],
      [0, '…War never changes.'],
      [1, 'Burgers do.'],
    ],
    refs: [
      r('Halo', 'a wake-up call for a Spartan'),
      r('Super Mario Bros.', '"in another castle"'),
      r('Fallout', '"War never changes"'),
    ],
  },
  {
    id: 'alert',
    cast: ['knight', 'ghost'],
    kind: 'chat',
    lines: [
      [0, 'Burger? Burger?! BURGEERRRR!'],
      [1, '…It’s right here. Behind the box.'],
      [0, 'Hidden in a cardboard box. Classic.'],
    ],
    refs: [r('Metal Gear Solid', 'the game-over cry, hiding in a cardboard box')],
  },
];

/** A meeting that hasn't played lately. */
export function pickEncounter(recent: RecentPicks, random: () => number = Math.random): Encounter {
  return fresh(ENCOUNTERS, recent, (e) => e.id, random) ?? ENCOUNTERS[0]!;
}
