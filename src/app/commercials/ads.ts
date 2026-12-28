import { Injectable, signal } from '@angular/core';
import { Clip } from '../clips';
import { RecentPicks, asList, fresh } from '../karma';

/** What the little advert drawing shows. */
export type AdArt =
  'stack' | 'wings' | 'rain' | 'pickle' | 'moon' | 'blade' | 'hex' | 'window' | 'petals' | 'sphere';

/** One fake burger commercial. Every brand here is made up. */
export interface Ad {
  id: string;
  brand: string;
  headline: string;
  tagline: string;
  /** The small print, read at speed by a man in a hurry. */
  fine: string;
  price: string;
  art: AdArt;
  /** Patties in the drawing (for the stacking kinds). */
  patties: number;
  /** Background, accent (always behind dark text) and text colours. */
  colors: readonly [bg: string, accent: string, text: string];
}

export const ADS: readonly Ad[] = [
  {
    id: 'mega-stack',
    brand: 'Mega Stack Tower',
    headline: 'The 17-Patty Skyscraper',
    tagline: 'One bun. Seventeen patties. Zero structural engineers.',
    fine: 'Not responsible for jaw dislocation. Patty count may vary with gravity.',
    price: '$9.99',
    art: 'stack',
    patties: 6,
    colors: ['#b71c1c', '#ffca28', '#fff8e1'],
  },
  {
    id: 'bun-voyage',
    brand: 'Bun Voyage Air',
    headline: 'Burgers at 30,000 feet',
    tagline: 'Seatbelts optional. Napkins mandatory.',
    fine: 'Turbulence may rearrange your toppings. Fries stowed in the overhead locker.',
    price: 'from $4.20',
    art: 'wings',
    patties: 1,
    colors: ['#0d47a1', '#ffb300', '#e3f2fd'],
  },
  {
    id: 'cheese-rain',
    brand: "Captain Cheddar's Weather Co.",
    headline: 'Tonight: 100% chance of cheese',
    tagline: 'Bring a bun, not an umbrella.',
    fine: 'Forecast not valid in lactose-intolerant regions. Slices may be square.',
    price: 'FREE*',
    art: 'rain',
    patties: 1,
    colors: ['#4a148c', '#ffa000', '#f3e5f5'],
  },
  {
    id: 'grill-sergeant',
    brand: 'Grill Sergeant',
    headline: 'Drop and give me twenty… patties!',
    tagline: 'Boot-camp charcoal. Flavour is not optional.',
    fine: 'Push-ups not included. Sergeant will judge your doneness preference.',
    price: '$6.66',
    art: 'stack',
    patties: 2,
    colors: ['#1b5e20', '#ff7043', '#e8f5e9'],
  },
  {
    id: 'big-dill',
    brand: 'Big Dill Pickle Co.',
    headline: 'Pickles so big they need their own bun',
    tagline: 'Crunch you can hear from the car park.',
    fine: 'Pickle may be larger than burger. Do not taunt the pickle.',
    price: '$2.50 each',
    art: 'pickle',
    patties: 1,
    colors: ['#33691e', '#cddc39', '#f1f8e9'],
  },
  {
    id: 'midnight',
    brand: 'Midnight Drive-Thru',
    headline: 'Open 25 hours a day',
    tagline: "We don't ask why you're here at 3 a.m.",
    fine: 'Staff may not be visible. Speaker voice may not be human. Please drive through.',
    price: '???',
    art: 'moon',
    patties: 1,
    colors: ['#0b1026', '#b39ddb', '#d1c4e9'],
  },
  {
    id: 'sesame',
    brand: 'Sesame Seed Census Bureau',
    headline: 'Every seed, counted by hand',
    tagline: 'This bun: 211 seeds. Probably.',
    fine: 'Recount available on request. Allow 6–8 weeks for seed verification.',
    price: '$0.01 per seed',
    art: 'stack',
    patties: 1,
    colors: ['#bf360c', '#fff59d', '#fff3e0'],
  },
  {
    id: 'ketchup-cannon',
    brand: "Ketchup Kevin's Condiment Cannon",
    headline: 'Sauce at the speed of sound',
    tagline: 'Wear a poncho. Kevin is not sorry.',
    fine: 'Kevin is not liable for walls, ceilings or neighbours. Mustard sold separately.',
    price: '$19.99',
    art: 'rain',
    patties: 1,
    colors: ['#b71c1c', '#fdd835', '#ffebee'],
  },
  // ---- Anime, manhwa and manga nods (premise-level only: no plot spoilers) ----
  {
    id: 'black-grill',
    brand: 'Black Grillmaster Steakhouse',
    headline: 'Portions too big to be called portions',
    tagline: 'Struggle with every bite.',
    fine: 'Cleaver is a slab of iron. Do not ask how he lifts it. Lone diners welcome.',
    price: '$66.60',
    art: 'blade',
    patties: 2,
    colors: ['#1a1a1a', '#ef5350', '#eeeeee'],
  },
  {
    id: 'entry-plug',
    brand: 'Entry Plug Shakes',
    headline: 'Get in the shake.',
    tagline: 'Sync ratio guaranteed above 40%.',
    fine: "Shake may taste faintly of blood. It's strawberry. You mustn't run away from your milkshake.",
    price: '¥400',
    art: 'hex',
    patties: 1,
    colors: ['#2e1a47', '#8bc34a', '#ede7f6'],
  },
  {
    id: 'status-window',
    brand: 'Status Window Snacks',
    headline: '[Hidden Quest] Eat one burger',
    tagline: 'Reward: +10 STR. Penalty: you will think about it all day.',
    fine: 'Window only visible to you. Logging in to the martial world not required. To hell with it, eat.',
    price: '1,000 gold',
    art: 'window',
    patties: 1,
    colors: ['#0d2a4a', '#4fc3f7', '#e1f5fe'],
  },
  {
    id: 'regression-diner',
    brand: 'Regression Diner',
    headline: 'Died before dessert? Wake up at breakfast.',
    tagline: 'Same menu. Every loop. You will get it right this time.',
    fine: 'Memories of previous lives included free. Hunters who copy our recipes will be noticed.',
    price: '$9.99 (again)',
    art: 'stack',
    patties: 3,
    colors: ['#263238', '#ffd54f', '#eceff1'],
  },
  {
    id: 'plum-blossom',
    brand: 'Plum Blossom Bun House',
    headline: 'Our buns bloom. Our sect is broke.',
    tagline: 'Hand-sliced with sword qi on a very famous mountain.',
    fine: 'Elders may shout. A disciple may be unusually confident. Tips go straight to roof repairs.',
    price: '3 silver taels',
    art: 'petals',
    patties: 1,
    colors: ['#4a0d2b', '#f48fb1', '#fce4ec'],
  },
  {
    id: 'nano-seasoning',
    brand: 'Nanomachine Seasoning Co.',
    headline: 'Microscopic chefs. Macroscopic flavour.',
    tagline: 'Seasoning that upgrades itself while you chew.',
    fine: 'Seasoning may install itself in your bloodstream. Side effects include sudden martial genius.',
    price: '$0.000001',
    art: 'rain',
    patties: 1,
    colors: ['#00332e', '#64ffda', '#e0f2f1'],
  },
  {
    id: 'one-press',
    brand: 'One-Press Grill',
    headline: 'One press. Done. Every time.',
    tagline: "Honestly, it's a bit boring how well it works.",
    fine: 'Cape not included. Daily training of 100 burgers recommended. Hair loss unrelated.',
    price: '$100 (sale on Thursdays)',
    art: 'stack',
    patties: 1,
    colors: ['#4e342e', '#ffeb3b', '#fff8e1'],
  },
  {
    id: 'goblin-proof',
    brand: 'Goblin-Proof Kitchens',
    headline: 'Checked for goblins. Twice. Three times.',
    tagline: 'We only do goblins. Burgers are a side business.',
    fine: 'Staff wear full armour at all times. Do not ask about the helmet.',
    price: '1 goblin bounty',
    art: 'moon',
    patties: 1,
    colors: ['#212121', '#aed581', '#f1f8e9'],
  },
  {
    id: 'black-sphere',
    brand: 'Black Sphere Kiosk',
    headline: 'You have died. Please choose a burger.',
    tagline: '100 points gets you a free drink.',
    fine: 'Kiosk may be rude. Points awarded for each burger finished within the time limit.',
    price: '0 points',
    art: 'sphere',
    patties: 1,
    colors: ['#101010', '#76ff03', '#f1f8e9'],
  },
  {
    id: 'grace-grill',
    brand: 'Grace Grill',
    headline: 'Try bun, but hole',
    tagline: 'Messages left by other diners. Some are true.',
    fine: 'Burger ahead, therefore try jumping. You will die a lot, but the patty respawns.',
    price: '10,000 runes',
    art: 'stack',
    patties: 2,
    colors: ['#2b2410', '#ffca28', '#fff8e1'],
  },
  {
    id: 'thousand-year-tree',
    brand: 'Thousand-Year Tree Burgers',
    headline: 'Grown, not grilled.',
    tagline: 'Please allow 1,000 years for your order.',
    fine: 'Our chef is a tree. Leveling up takes a while. Squirrels may judge you.',
    price: '1 acorn',
    art: 'petals',
    patties: 1,
    colors: ['#1b3a1b', '#c5e1a5', '#f1f8e9'],
  },
  {
    id: 'field-rations',
    brand: 'Imperial Field Rations',
    headline: 'Efficiency, served at altitude.',
    tagline: 'Approved by a very small, very efficient officer.',
    fine: 'Complaints will be forwarded to a higher power, who will be blamed. Coffee is real.',
    price: '1 reichsmark',
    art: 'wings',
    patties: 1,
    colors: ['#37474f', '#ffb74d', '#eceff1'],
  },
  // ---- Game nods (premise-level, original art) ----
  {
    id: 'supersoldier',
    brand: 'Supersoldier Combo',
    headline: 'Finish the fight. With fries.',
    tagline: 'Shields recharge between bites.',
    fine: 'Ring-shaped onion rings available. Armour not required, but strongly encouraged.',
    price: '117 credits',
    art: 'hex',
    patties: 2,
    colors: ['#1b3d2a', '#a5d6a7', '#e8f5e9'],
  },
  {
    id: 'hero-of-buns',
    brand: 'Hero of Buns Supply Co.',
    headline: "It's dangerous to grill alone. Take this.",
    tagline: 'One burger, raised dramatically above your head.',
    fine: 'Heart containers sold separately. Please do not break the pots in store.',
    price: '20 rupees',
    art: 'rain',
    patties: 1,
    colors: ['#1a3a12', '#ffd54f', '#f1f8e9'],
  },
  {
    id: 'knee-tavern',
    brand: 'The Arrow & Knee Tavern',
    headline: 'I used to eat salad…',
    tagline: '…then I took a burger to the knee.',
    fine: 'Guards may comment on your order. Cheese wheels roll downhill. Sweetrolls guarded at all times.',
    price: '5 septims',
    art: 'moon',
    patties: 1,
    colors: ['#2a2118', '#e0c27a', '#f5ecd7'],
  },
  {
    id: 'class-trial',
    brand: 'Class Trial Café',
    headline: "No, that's a burger!",
    tagline: 'Present your evidence (fries) to the court.',
    fine: 'The ketchup here is pink. Nobody knows why. Hope tastes better than despair.',
    price: '¥1,000',
    art: 'window',
    patties: 1,
    colors: ['#1a0a14', '#ff80c0', '#fce4ec'],
  },
  {
    id: 'ever-after',
    brand: 'Ever After Charms & Buns',
    headline: 'Tear the bun. Everyone keeps a piece.',
    tagline: "Friendship, forever. Probably. It's just a charm.",
    fine: 'Best performed after school with friends. Not in an old wooden building. Definitely not at night.',
    price: 'free (with paper doll)',
    art: 'moon',
    patties: 1,
    colors: ['#140c0c', '#ef9a9a', '#ffebee'],
  },
  {
    id: 'test-chamber',
    brand: 'Test Chamber Bakery',
    headline: 'The burger is not a lie.',
    tagline: 'There will also be cake. Allegedly.',
    fine: 'Bring a portal-safe lunchbox. Companion cube not edible. Science requires a burger.',
    price: '$0 (for science)',
    art: 'sphere',
    patties: 1,
    colors: ['#263238', '#ffab40', '#eceff1'],
  },
];

/** A few words in a clip's title or source details suggest an advert to go with it. */
const THEMES: readonly (readonly [RegExp, string])[] = [
  [/cheese|cheddar|melt/i, 'cheese-rain'],
  [/pickle|dill|krabby|sponge/i, 'big-dill'],
  [/night|horror|creep|scary|\bit\b|ghost|dark/i, 'midnight'],
  [/big ?mac|whopper|stack|double|triple|tower|giant/i, 'mega-stack'],
  [/ketchup|sauce|mustard|condiment/i, 'ketchup-cannon'],
  [/plane|fly|flight|sky|air/i, 'bun-voyage'],
  [/army|soldier|military|sergeant|grill|bbq|barbecue/i, 'grill-sergeant'],
  [/seed|sesame|bun|bread/i, 'sesame'],
  [/berserk|giant sword|dark fantasy/i, 'black-grill'],
  [/evangelion|\beva\b|mecha|robot|angel/i, 'entry-plug'],
  [/level ?up|quest|status|system|game|rpg|murim login/i, 'status-window'],
  [/regress|again|loop|repeat|rewind|time travel/i, 'regression-diner'],
  [/murim|martial|wuxia|sect|plum|blossom|mount hua/i, 'plum-blossom'],
  [/nano|tech|machine|robot/i, 'nano-seasoning'],
  [/one ?punch|punch|hero|bald/i, 'one-press'],
  [/goblin|armou?r|knight/i, 'goblin-proof'],
  [/gantz|sphere|ball|died/i, 'black-sphere'],
  [/elden|souls|erdtree|bonfire|tarnished/i, 'grace-grill'],
  [/tree|forest|plant|nature/i, 'thousand-year-tree'],
  [/war|empire|military|officer|tanya/i, 'field-rations'],
  [/halo|spartan|master chief|covenant/i, 'supersoldier'],
  [/zelda|hyrule|triforce|rupee/i, 'hero-of-buns'],
  [/skyrim|elder scrolls|oblivion|morrowind|dragonborn/i, 'knee-tavern'],
  [/danganronpa|class trial|despair/i, 'class-trial'],
  [/corpse party|charm|school/i, 'ever-after'],
  [/portal|cake|science|test/i, 'test-chamber'],
];

function words(clip: Clip | null | undefined): string {
  if (!clip) return '';
  return [clip.title, clip.source?.title, clip.source?.channel, clip.source?.notes]
    .filter(Boolean)
    .join(' ');
}

/**
 * The advert for the break before a clip: now and then one that fits the clip,
 * otherwise one that hasn't been shown lately (never a recent one).
 */
export function pickAd(
  clip: Clip | null | undefined,
  recent: RecentPicks,
  random: () => number = Math.random,
): Ad {
  const seen = asList(recent);
  const text = words(clip);
  const themed = THEMES.find(([re, id]) => !seen.includes(id) && re.test(text))?.[1];
  if (themed && random() < THEMED_AD) return ADS.find((a) => a.id === themed)!;
  return fresh(ADS, seen, (a) => a.id, random) ?? ADS[0]!;
}

/** How often the ad is picked to fit the clip (otherwise: one not seen lately). */
const THEMED_AD = 0.4;

const KEY = 'burger.ads';
/** How long a break lasts, in seconds (skippable at any time). */
export const BREAK_SECONDS = 5;

/** Whether "Consume Another" shows a commercial break first. On by default; remembered. */
@Injectable({ providedIn: 'root' })
export class AdBreaks {
  readonly enabled = signal(AdBreaks.load());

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
