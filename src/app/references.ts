/**
 * What every nod on the site refers to, for the browser console. All of them stay at
 * premise level (no spoilers) and all the art is original. `null` means an original
 * gag with no particular reference.
 */

export interface Reference {
  /** The work(s) it nods to. */
  work: string;
  /** What the nod is, in a few words. */
  note: string;
}

const ref = (work: string, note: string): Reference => ({ work, note });

/** Burger moments, by kind. */
export const MOMENT_REFS: Record<string, Reference | null> = {
  explode: null,
  anime: ref('Anime in general', 'a chibi girl walking past with a burger'),
  dance: ref(
    '"Hamburger, cheeseburger, big mac, whopper" and dance memes',
    'dancing burgers under disco lights',
  ),
  tensho: ref('Bleach', 'Getsuga Tenshō, the crescent-shaped slash'),
  magnum: ref('Resident Evil', 'the magnum, and an item-acquired line'),
  bride: ref('Kill Bill (Quentin Tarantino)', 'the yellow-and-black wipe and a sword'),
  dragon: ref('Enter the Dragon (Bruce Lee)', 'kung fu kick and "Enter the Burger"'),
  chapter: ref(
    'Quentin Tarantino films (Pulp Fiction and others)',
    'chapter title cards, the Big Kahuna Burger, the Royale with Cheese',
  ),
  creep: ref('Horror films', 'something watching from under the bun'),
  commercial: ref('Old TV broadcasts', 'colour bars and static'),
  berserk: ref('Berserk (Kentaro Miura)', 'a sword far too big to be called a sword'),
  eva: ref(
    'Neon Genesis Evangelion',
    'hex-grid alerts, "Pattern Blue", title cards and "get in the robot"',
  ),
  status: ref(
    'Murim Login, To Hell With the Status Window, Magical Buffs, Shadow Slave',
    'status windows and hidden quests',
  ),
  regress: ref(
    'Absolute Regression, Eternally Regressing Knight, A Regressor’s Tale, SSS-Class Suicide Hunter',
    'regression: going back and doing it again',
  ),
  murim: ref(
    'Return of the Blossoming Blade, Nano Machine, Murim stories',
    'plum blossom swordsmanship, sword qi, the Heavenly Demon, nanomachines',
  ),
  messages: ref('Elden Ring and the Souls games', 'messages left on the ground by other players'),
  trial: ref('Danganronpa', 'class trials and shooting down a statement with a truth bullet'),
  charm: ref('Corpse Party', 'a friendship charm with a paper doll, torn into pieces'),
  itemget: ref('The Legend of Zelda', 'holding a new item overhead; "It’s dangerous to go alone"'),
};

/** Captions that point somewhere more specific than their moment. */
export const CAPTION_REFS: Record<string, Reference> = {
  'BURGER&!': ref('Yotsuba&! (Kiyohiko Azuma)', 'the "Yotsuba&…" chapter titles'),
  'SO I’M A BURGER, SO WHAT?': ref('So I’m a Spider, So What?', 'the title'),
  'REINCARNATED AS A CHEESEBURGER': ref(
    'Isekai manga and anime',
    'reincarnated as something unexpected',
  ),
  'BANKAI: DOUBLE PATTY': ref('Bleach', 'Bankai, a sword’s final release'),
  'THE BURGER HAS BEEN DEALT WITH': ref('Resident Evil', 'a line after a boss goes down'),
  'CHAPTER 5: THE BIG KAHUNA BURGER': ref('Pulp Fiction', 'the Big Kahuna Burger'),
  'CHAPTER 3: A ROYALE WITH CHEESE': ref(
    'Pulp Fiction',
    'what they call a Quarter Pounder in Paris',
  ),
  'SEASONED BY NANOMACHINES': ref('Nano Machine', 'nanomachines inside the hero'),
  'PLUM BLOSSOM BUN TECHNIQUE': ref(
    'Return of the Blossoming Blade',
    'the Mount Hua plum blossom sword',
  ),
  'HEAVENLY DEMON DRIVE-THRU': ref('Murim stories', 'the Heavenly Demon'),
};

/** Commercial breaks, by ad id. */
export const AD_REFS: Record<string, Reference | null> = {
  'mega-stack': null,
  'bun-voyage': null,
  'cheese-rain': null,
  'grill-sergeant': null,
  'big-dill': null,
  midnight: null,
  sesame: null,
  'ketchup-cannon': null,
  'black-grill': ref('Berserk', 'the Black Swordsman and a slab-of-iron sword; "struggle"'),
  'entry-plug': ref(
    'Neon Genesis Evangelion',
    'entry plugs, sync ratios, "get in the robot", "I mustn’t run away"',
  ),
  'status-window': ref(
    'Murim Login, To Hell With the Status Window',
    'hidden quests in a status window',
  ),
  'regression-diner': ref(
    'Absolute Regression, Eternally Regressing Knight, SSS-Class Suicide Hunter',
    'regressing to try again',
  ),
  'plum-blossom': ref(
    'Return of the Blossoming Blade',
    'the broke Mount Hua Sect and its plum blossom sword',
  ),
  'nano-seasoning': ref('Nano Machine', 'nanomachines in the bloodstream'),
  'one-press': ref('One-Punch Man', 'one punch, done; the daily training; the cape'),
  'goblin-proof': ref('Goblin Slayer', 'only goblins, always in armour, never the helmet off'),
  'black-sphere': ref('GANTZ', 'the black sphere, the points and the time limit'),
  'grace-grill': ref(
    'Elden Ring',
    'sites of grace, runes and messages like "try finger, but hole"',
  ),
  'thousand-year-tree': ref('Starting Over as a Tree', 'reborn as a tree, levelling up slowly'),
  'field-rations': ref('The Saga of Tanya the Evil', 'a tiny, efficient officer and "Being X"'),
  supersoldier: ref('Halo', '"Finish the fight", recharging shields, ring worlds'),
  'hero-of-buns': ref(
    'The Legend of Zelda',
    '"It’s dangerous to go alone", rupees, heart containers, pots',
  ),
  'knee-tavern': ref(
    'The Elder Scrolls V: Skyrim',
    '"I took an arrow to the knee", cheese wheels, sweetrolls, septims',
  ),
  'class-trial': ref('Danganronpa', 'class trials, truth bullets, pink blood, hope vs despair'),
  'ever-after': ref('Corpse Party', 'the friendship charm at school after hours'),
  'test-chamber': ref('Portal', '"The cake is a lie", test chambers and the companion cube'),
};

/** The corner mascot's lines. */
export const LINE_REFS: Record<string, Reference> = {
  "It's dangerous to grill alone. Take this! 🍔": ref(
    'The Legend of Zelda',
    '"It’s dangerous to go alone! Take this."',
  ),
  'I used to eat salad. Then I took a burger to the knee.': ref(
    'The Elder Scrolls V: Skyrim',
    'the arrow to the knee',
  ),
  'Wake up, Spartan. Lunch is ready.': ref('Halo', 'a wake-up call for a Spartan'),
  'The burger is a lie. (It is not. Eat it.)': ref('Portal', '"The cake is a lie"'),
  'Thank you! But your burger is in another castle.': ref(
    'Super Mario Bros.',
    '"Our princess is in another castle"',
  ),
  'Burger? BURGER?! BURGEERRRR!': ref(
    'Metal Gear Solid',
    'the "Snake? Snake?! SNAAAKE!" game-over cry',
  ),
  'War never changes. Burgers do.': ref('Fallout', '"War. War never changes."'),
  'Try bun, but hole.': ref('Elden Ring', 'the "try finger, but hole" message'),
  'Let the class trial begin! Who ate the pickles?': ref('Danganronpa', 'class trials'),
  'Did you hear footsteps in the kitchen just now…?': ref(
    'Corpse Party',
    'the creeping dread of an empty school',
  ),
  'Tear the bun into pieces. Everyone keeps one. Forever.': ref(
    'Corpse Party',
    'the friendship charm',
  ),
  'Hey! Watch! 🍔': ref(
    'The Legend of Zelda: Ocarina of Time',
    'the fairy companion’s "Hey! Listen!"',
  ),
  'Get in the burger.': ref('Neon Genesis Evangelion', '"Get in the robot"'),
  'That spatula is too big to be called a spatula.': ref(
    'Berserk',
    'a sword too big to be called a sword',
  ),
  '[System] Daily quest: 1 burger. Penalty: none, just eat.': ref(
    'Status-window manhwa',
    'daily quests and penalties',
  ),
  "I've regressed 1,042 times and the burger is still good.": ref(
    'Regression manhwa',
    'living the same days again',
  ),
  'One press. Done. Kind of boring, honestly.': ref('One-Punch Man', 'too strong to be challenged'),
  'Nanomachines, sauce.': ref('Nano Machine and Metal Gear Rising', 'nanomachines'),
  'Our sect is broke, but our buns bloom.': ref(
    'Return of the Blossoming Blade',
    'the broke Mount Hua Sect',
  ),
  'Checked for goblins. Twice.': ref('Goblin Slayer', 'only ever goblins'),
  'So I’m a burger. So what?': ref('So I’m a Spider, So What?', 'the title'),
  'Burgers! Burgers are great! 🍔': ref('Yotsuba&!', 'boundless enthusiasm for ordinary things'),
};

/** The widgets: medals, achievements and skill-ups. */
export const WIDGET_REFS: Record<'medal' | 'achievement' | 'skill', Reference> = {
  medal: ref('Halo', 'multi-kill medals (Double Kill, Triple Kill, Overkill, Killtacular…)'),
  achievement: ref('Xbox', 'achievement unlocked toasts and Gamerscore'),
  skill: ref('The Elder Scrolls V: Skyrim', '"Skill increased to…" notifications'),
};

let introduced = false;

/**
 * Logs what just appeared and what it nods to, in the browser console. Original
 * gags (no reference) are logged as such.
 */
export function logReference(
  what: string,
  shown: string,
  reference: Reference | null | undefined,
): void {
  if (typeof console === 'undefined') return;
  if (!introduced) {
    introduced = true;
    console.info(
      '%c🍔 Burger references%c are logged here as they appear. All spoiler-free (premise-level nods only), all original art.',
      'font-weight:bold;color:#ffb74d',
      'color:inherit',
    );
  }
  const where = reference ? `${reference.work} — ${reference.note}` : 'an original gag';
  console.info(
    `%c🍔 ${what}%c “${shown}” → ${where}`,
    'font-weight:bold;color:#ffb74d',
    'color:inherit',
  );
}
