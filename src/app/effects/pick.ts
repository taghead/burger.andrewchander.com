import { Clip } from '../clips';
import { RecentPicks, asList, fresh } from '../karma';

export type EffectKind =
  | 'explode'
  | 'anime'
  | 'dance'
  | 'tensho'
  | 'magnum'
  | 'bride'
  | 'dragon'
  | 'chapter'
  | 'creep'
  | 'commercial'
  | 'berserk'
  | 'eva'
  | 'status'
  | 'regress'
  | 'murim'
  | 'messages'
  | 'trial'
  | 'charm'
  | 'itemget';

export const EFFECTS: readonly EffectKind[] = [
  'explode',
  'anime',
  'dance',
  'tensho',
  'magnum',
  'bride',
  'dragon',
  'chapter',
  'creep',
  'commercial',
  'berserk',
  'eva',
  'status',
  'regress',
  'murim',
  'messages',
  'trial',
  'charm',
  'itemget',
];

/** How often a press of "Consume Another" sets off a burger moment. */
export const CHANCE = 0.5;

/** Clip words that suggest a moment (checked against title and source details). */
const KEYWORDS: [RegExp, EffectKind][] = [
  [/danganronpa|class trial|despair|mystery|detective|murder/i, 'trial'],
  [/corpse party|school|haunted|charm|paper doll/i, 'charm'],
  [/zelda|hyrule|triforce|rupee|treasure|item/i, 'itemget'],
  [/berserk|black sword|giant sword|dark fantasy/i, 'berserk'],
  [/evangelion|\beva\b|mecha|robot|giant robot|angel/i, 'eva'],
  [/level ?up|quest|status|system|game|rpg|dungeon|tower|stream/i, 'status'],
  [/regress|again|loop|repeat|rewind|time travel|reincarn/i, 'regress'],
  [/murim|martial|wuxia|cultivat|sect|plum|blossom|nano/i, 'murim'],
  [/elden|souls|erdtree|bonfire|tarnished/i, 'messages'],
  [/horror|scary|creep|haunt|\bit\b|ghost|zombie|night/i, 'creep'],
  [/commercial|advert|\bad\b|mcdonald|tv|broadcast/i, 'commercial'],
  [/danc|song|music|sing|meme|whopper|big mac|squidward/i, 'dance'],
  [/japan|anime|chan\b|kawaii|umaru|senpai|manga/i, 'anime'],
  [/sword|katana|ninja|samurai|kill/i, 'bride'],
  [/kung ?fu|karate|dragon|fight/i, 'dragon'],
  [/gun|zombie|resident|shoot/i, 'magnum'],
  [/borgir|deluxe|double|explod|big\b|mega/i, 'explode'],
  [/krabby|patty|spongebob/i, 'tensho'],
];

/** The moment that matches a clip's words, if any. */
export function themedEffect(clip: Clip | null | undefined): EffectKind | null {
  if (!clip) return null;
  const text = [clip.title, clip.source?.title, clip.source?.channel, clip.source?.notes]
    .filter(Boolean)
    .join(' ');
  return KEYWORDS.find(([re]) => re.test(text))?.[1] ?? null;
}

/**
 * Decides whether a press sets off a moment, and which: usually one that fits
 * the clip's title or source details, otherwise any (never the same twice in a row).
 */
export function pickEffect(
  clip: Clip | null | undefined,
  recent: RecentPicks,
  random: () => number = Math.random,
): EffectKind | null {
  if (random() >= CHANCE) return null;
  // A moment that fits the clip now and then, unless it played recently…
  const themed = themedEffect(clip);
  if (themed && !asList(recent).includes(themed) && random() < THEMED) return themed;
  // …otherwise one that hasn't played lately.
  return fresh(EFFECTS, recent, (e) => e, random) ?? null;
}

/** How often a moment is picked to fit the clip (otherwise: anything not seen lately). */
const THEMED = 0.35;

/** The caption shown with each moment (short parody lines, all burger-themed). */
export const CAPTIONS: Record<EffectKind, string[]> = {
  explode: ['BURGER DETONATED', 'CRITICAL PATTY MASS', 'EXTRA CHEESE. EXTRA BOOM.'],
  anime: [
    'いただきます! (itadakimasu!)',
    'Burger-senpai noticed you',
    'Episode 12: The Last Bite',
    'BURGER&!',
    'SO I’M A BURGER, SO WHAT?',
    'REINCARNATED AS A CHEESEBURGER',
  ],
  dance: ['BURGER BOOGIE', 'PATTY ON THE DANCE FLOOR', 'BUN, TWO, THREE, FOUR'],
  tensho: ['GETSUGA… BUNSHO!', 'BANKAI: DOUBLE PATTY', 'CRESCENT SESAME SLASH'],
  magnum: [
    'MAGNUM. NO SAVE POINT.',
    'THE BURGER HAS BEEN DEALT WITH',
    'ITEM ACQUIRED: CHEESEBURGER',
  ],
  bride: [
    'CHAPTER 2: THE BURGER BRIDE',
    'SHE HAS A SESAME SWORD',
    'REVENGE IS A DISH BEST SERVED HOT',
  ],
  dragon: ['ENTER THE BURGER', 'BOARDS DON’T HIT BACK. BUNS DO.', 'HWAAAA-PATTY!'],
  chapter: [
    'CHAPTER 5: THE BIG KAHUNA BURGER',
    'CHAPTER 3: A ROYALE WITH CHEESE',
    'CHAPTER 9: PULP FRIES-TION',
  ],
  creep: ['it’s under the bun…', 'the patty is watching', 'something ate the pickles'],
  commercial: [
    'WE’LL BE RIGHT BACK AFTER THIS BURGER',
    'NOW 50% MORE BURGER',
    'PLEASE STAND BY… GRILLING',
  ],
  // The anime, manhwa and manga nods stay at premise level: no plot spoilers.
  berserk: [
    'THAT WAS TOO BIG TO BE CALLED A SPATULA',
    'THE BLACK GRILLMASTER',
    'STRUGGLE. THEN EAT.',
  ],
  eva: ['WARNING: PATTERN BURGER', 'GET IN THE BURGER.', 'SYNC RATIO: 41.3% (MEDIUM RARE)'],
  status: [
    '[QUEST COMPLETE] BURGER CONSUMED',
    'LEVEL UP! GRILL MASTERY 99',
    '[SYSTEM] YOU HAVE BEEN CHOSEN… FOR LUNCH',
  ],
  regress: [
    'REGRESSION #1,042: SAME BURGER, NEW YOU',
    'I’VE EATEN THIS BURGER BEFORE…',
    'BACK TO THE FIRST BITE',
  ],
  murim: ['PLUM BLOSSOM BUN TECHNIQUE', 'HEAVENLY DEMON DRIVE-THRU', 'SEASONED BY NANOMACHINES'],
  messages: ['BURGER AHEAD, THEREFORE TRY BUN', 'PRAISE THE PATTY', 'TRY BUN, BUT HOLE'],
  trial: ['NO, THAT’S A BURGER!', 'I’LL SHOOT THAT BUN DOWN!', 'CLASS TRIAL: WHO ATE THE PICKLES?'],
  charm: [
    'BURGER EVER AFTER',
    'TEAR THE BUN. EVERYONE KEEPS A PIECE.',
    'DID YOU HEAR FOOTSTEPS IN THE KITCHEN?',
  ],
  itemget: ['YOU GOT A BURGER!', 'IT’S DANGEROUS TO GO ALONE. TAKE THIS.', 'BURGER CONTAINER +1'],
};
