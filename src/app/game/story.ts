/**
 * The burger game's story, told as a visual novel in chapters after the opening five
 * panels (rules.ts STORY, unchanged). It drifts from cheerful into psychological
 * horror: the burger loses its bun and becomes meat, then a meat factory, then
 * something worse that is only ever implied. Never graphic: no gore, no bodies.
 *
 * The heart of it: being one cog in a machine that runs on everyone pressing the
 * button (nothing political, just the shift that never ends).
 *
 * Original writing. In form it borrows heavily from Master Detective Archives:
 * RAIN CODE (a rain-soaked city, a detective who forgets, a partner from the other
 * side, mystery labyrinths) and Danganronpa (class trials, nonstop debates, truth
 * bullets, a cheerful host on every monitor), and from the unreliable narrator of
 * "milk inside a bag of milk inside a bag of milk". All characters and events are
 * original; no spoilers for any of them. In the back, an implied ritual (candles in
 * threes, a chalk circle, robed shapes) is never shown doing anything.
 */

export type Speaker =
  'narrator' | 'you' | 'buddy' | 'mira' | 'manager' | 'screen' | 'ketch' | 'host' | 'robes';

export const SPEAKERS: Record<Speaker, string> = {
  narrator: '',
  you: 'You',
  buddy: 'Buddy',
  mira: 'Mira',
  manager: 'The Manager',
  screen: 'The screen',
  ketch: 'Ketch',
  host: 'Mr. Combo',
  robes: 'The Night Shift',
};

export interface Line {
  who: Speaker;
  text: string;
}

export interface Choice {
  label: string;
  /** What's said after picking it. */
  reply: readonly Line[];
}

/** A class trial's nonstop debate: shoot the weak point with the right truth bullet. */
export interface Trial {
  /** The statements, in turn; one has a weak point (the words to shoot). */
  statements: readonly { who: Speaker; text: string; weak?: string }[];
  /** Truth bullets to choose from (the clues gathered so far). */
  bullets: readonly string[];
  answer: string;
  /** Said after a wrong shot (then try again). */
  miss: Line;
  /** Said after the right one. */
  win: readonly Line[];
}

export interface Chapter {
  id: string;
  n: number;
  title: string;
  /** 1 cheerful, 2 off, 3 meat factory, 4 the worst (implied). Drives the art. */
  act: 1 | 2 | 3 | 4;
  /** Plays on reaching this stage. */
  unlockLevel: number;
  bg: 'night-road' | 'desk' | 'factory' | 'booth' | 'void' | 'labyrinth' | 'trial' | 'ritual';
  lines: readonly Line[];
  /** A class trial after the lines (before any choice). */
  trial?: Trial;
  /** The trial can't be skipped (the detective game's duels). */
  noSkip?: boolean;
  /** A choice after the lines (the replies play, then the chapter ends). */
  choices?: readonly Choice[];
  /** The clue the detective notes down. */
  clue?: string;
}

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'overtime',
    n: 1,
    title: 'Overtime',
    act: 1,
    unlockLevel: 2,
    bg: 'night-road',
    lines: [
      {
        who: 'narrator',
        text: 'You clock out at midnight. The grill is still warm. It is always warm.',
      },
      { who: 'buddy', text: 'Great shift! Two hundred patties! That’s a record!' },
      { who: 'you', text: 'Was it? I don’t remember most of them.' },
      { who: 'buddy', text: 'Nobody does. That’s what makes it fun.' },
      {
        who: 'narrator',
        text: 'On the drive home, every sign has a burger on it. You don’t remember anyone putting them up.',
      },
      {
        who: 'mira',
        text: 'Hey. You’re the cook from the night shift, right? I’m Mira. My brother started at your place last week.',
      },
      { who: 'mira', text: 'He hasn’t come home since.' },
      { who: 'you', text: 'I’ll ask the manager tomorrow.' },
      {
        who: 'mira',
        text: 'Thanks. He said the job was easy. He said you just keep pressing the button.',
      },
      { who: 'narrator', text: 'You press the accelerator. It feels exactly like the button.' },
    ],
    clue: 'A brother who started on the night shift and never came home.',
  },
  {
    id: 'three-am',
    n: 2,
    title: '3 A.M.',
    act: 2,
    unlockLevel: 3,
    bg: 'desk',
    lines: [
      { who: 'narrator', text: 'You can’t sleep. You type: where does our meat come from?' },
      { who: 'screen', text: 'Our patties are 100% real.' },
      { who: 'screen', text: 'Our patties are 100% real.' },
      { who: 'screen', text: 'Our patties are 100% real. Please go to sleep.' },
      { who: 'buddy', text: 'You should go to bed. Big shift tomorrow.' },
      { who: 'you', text: 'Buddy… where’s your bun?' },
      { who: 'buddy', text: 'What bun? I’ve always looked like this.' },
      {
        who: 'narrator',
        text: 'In the dark of the screen you catch your reflection. You look tired. You look… seasoned.',
      },
      {
        who: 'mira',
        text: 'The manager says nobody called Tomas ever worked there. But I found his badge in your car park.',
      },
    ],
    choices: [
      { label: 'Go to sleep', reply: [{ who: 'narrator', text: 'You don’t.' }] },
      {
        label: 'Go to sleep.',
        reply: [{ who: 'narrator', text: 'You didn’t read that properly. You don’t.' }],
      },
    ],
    clue: 'Tomas’s staff badge, found in the car park.',
  },
  {
    id: 'the-gate',
    n: 3,
    title: 'The Door Behind the Freezer',
    act: 3,
    unlockLevel: 4,
    bg: 'factory',
    lines: [
      {
        who: 'narrator',
        text: 'Behind the freezer there’s a door you’ve walked past a thousand times. It has always been there. You have never seen it.',
      },
      {
        who: 'narrator',
        text: 'Below: belts, hooks, crates stamped PRODUCT. It smells like the grill.',
      },
      { who: 'manager', text: 'Back to work. The lunch rush starts in four hours.' },
      { who: 'you', text: 'What is this place?' },
      { who: 'manager', text: 'Supply. Everything you’ve ever served came through here.' },
      {
        who: 'narrator',
        text: 'On the hooks hang work uniforms. Dozens of them, each with a name tag. They sway, though there is no wind.',
      },
      { who: 'mira', text: 'That one says TOMAS.' },
      { who: 'narrator', text: 'The uniform is still warm. It is always warm.' },
    ],
    clue: 'Uniforms on the hooks, each with a name tag.',
  },
  {
    id: 'processing',
    n: 4,
    title: 'Processing',
    act: 4,
    unlockLevel: 5,
    bg: 'booth',
    lines: [
      {
        who: 'narrator',
        text: 'A control booth looks down on the line. One button glows on the desk: CONSUME ANOTHER.',
      },
      { who: 'manager', text: 'Every press feeds someone. That’s all a restaurant is.' },
      { who: 'narrator', text: 'The ledger beside it doesn’t list cuts of meat. It lists names.' },
      {
        who: 'narrator',
        text: 'Customers who never came back for a second visit. Night-shift cooks. A Tomas.',
      },
      {
        who: 'narrator',
        text: 'The last line of the ledger is blank. The pen is already in your hand.',
      },
      { who: 'mira', text: 'Okay, detective. Who’s the product?' },
    ],
    choices: [
      { label: 'The cows', reply: [{ who: 'manager', text: 'There were never any cows.' }] },
      {
        label: 'The customers',
        reply: [
          {
            who: 'manager',
            text: 'Close. Customers become cooks. Cooks become customers. Round and round.',
          },
        ],
      },
      {
        label: 'Me',
        reply: [
          { who: 'manager', text: 'Correct. You’ve been on the menu since your first shift.' },
        ],
      },
    ],
    clue: 'A ledger of names, with one blank line left.',
  },
  {
    id: 'labyrinth',
    n: 6,
    title: 'The Mystery Labyrinth',
    act: 4,
    unlockLevel: 33,
    bg: 'labyrinth',
    lines: [
      {
        who: 'narrator',
        text: 'It is raining inside the restaurant. Nobody else seems to notice.',
      },
      {
        who: 'ketch',
        text: 'Finally. You can see me. I’m Ketch. I live in the smoke over your grill. I’ve been here for every shift.',
      },
      { who: 'you', text: 'Are you… a ghost?' },
      {
        who: 'ketch',
        text: 'I’m your partner. Detectives need partners. And you, Cook, are about to become a detective.',
      },
      {
        who: 'narrator',
        text: 'The freezer door is a hallway now. The hallway is a maze. Every door has a number on it.',
      },
      {
        who: 'ketch',
        text: 'A mystery turns into a labyrinth when nobody wants it solved. Read the doors.',
      },
      {
        who: 'narrator',
        text: '3. 33. 333. Every door is a three. Every employee number is a three.',
      },
      { who: 'you', text: 'Mine is 666.' },
      {
        who: 'ketch',
        text: 'Then you’re the one they’ve been counting towards. Let’s find out why.',
      },
    ],
    clue: 'Every employee number is made of threes. Yours is 666.',
  },
  {
    id: 'trial-clocked-out',
    n: 7,
    title: 'Class Trial: Who Clocked Out?',
    act: 4,
    unlockLevel: 111,
    bg: 'trial',
    lines: [
      {
        who: 'host',
        text: 'Ding dong! Good evening, staff! It’s time for everyone’s favourite team-building exercise: a class trial!',
      },
      {
        who: 'host',
        text: 'Somebody on the night shift has gone missing. Find out who did it, and everybody gets a bonus burger!',
      },
      { who: 'ketch', text: 'Listen for the lie. Then shoot it with the truth.' },
    ],
    trial: {
      statements: [
        { who: 'buddy', text: 'Nobody’s missing! The night shift is all here, smiling!' },
        {
          who: 'manager',
          text: 'Everyone clocked out on time. The time cards prove it.',
          weak: 'clocked out on time',
        },
        { who: 'buddy', text: 'Tomas just went home early! Home is very far away!' },
      ],
      bullets: ['A warm uniform on a hook', 'Every time card is stamped 3:33', 'A ledger of names'],
      answer: 'Every time card is stamped 3:33',
      miss: {
        who: 'host',
        text: 'Puhuhu… wrong! That bullet bounced right off. Try again, detective!',
      },
      win: [
        { who: 'you', text: 'No, that’s wrong! Every card says 3:33. Nobody clocks out at 3:33.' },
        { who: 'you', text: 'Nobody here clocks out at all.' },
        {
          who: 'host',
          text: 'Correct! What a clever cog! Your bonus burger is on the line. Literally!',
        },
        { who: 'mira', text: 'He never clocked out. That means he’s still on shift. Somewhere.' },
      ],
    },
    clue: 'Every time card is stamped 3:33. Nobody ever clocks out.',
  },
  {
    id: 'candles',
    n: 8,
    title: 'Candles in Threes',
    act: 4,
    unlockLevel: 333,
    bg: 'ritual',
    lines: [
      {
        who: 'narrator',
        text: 'Behind the last freezer, someone has drawn a circle in chalk. A triangle sits inside it.',
      },
      {
        who: 'narrator',
        text: 'Three candles at each corner. Twelve signs around the edge. The whole night shift stands around it in long dark robes.',
      },
      {
        who: 'robes',
        text: 'One burger. Three burgers. Thirty-three burgers. Three hundred and thirty-three.',
      },
      {
        who: 'ketch',
        text: 'They aren’t cooking. They’re counting. They’ve been counting since before you were hired.',
      },
      {
        who: 'mira',
        text: 'Their hoods have shapes on top. Like horns. Please tell me those are just hoods.',
      },
      {
        who: 'ketch',
        text: 'Don’t look at the shadow on the wall. It is bigger than any of them.',
      },
      {
        who: 'robes',
        text: 'Six hundred and sixty-six. We are almost at the number. We only need one more pair of hands.',
      },
    ],
    choices: [
      {
        label: 'Step into the circle',
        reply: [
          {
            who: 'narrator',
            text: 'The robes make room for you. Someone hands you a spatula. It is warm.',
          },
          { who: 'ketch', text: 'Good. Get close. You can’t solve a machine from outside it.' },
        ],
      },
      {
        label: 'Blow out a candle',
        reply: [
          { who: 'narrator', text: 'The flame goes out. Every robe turns towards you at once.' },
          {
            who: 'narrator',
            text: 'Then, very calmly, someone lights it again. They have done this many times.',
          },
          {
            who: 'ketch',
            text: 'The machine doesn’t mind a cog that wobbles. It just keeps turning.',
          },
        ],
      },
    ],
    clue: 'A chalk circle, a triangle, candles in threes, and a shadow with horns.',
  },
  {
    id: 'trial-product',
    n: 9,
    title: 'Class Trial: Who Runs the Machine?',
    act: 4,
    unlockLevel: 666,
    bg: 'trial',
    lines: [
      {
        who: 'host',
        text: 'Ding dong! Stage 666! Such a nice round number. It’s time for the final team-building exercise!',
      },
      {
        who: 'host',
        text: 'The question tonight: who is running this place? Answer right, and you can go home!',
      },
      {
        who: 'ketch',
        text: 'Remember everything. The doors, the time cards, the candles. Then aim.',
      },
    ],
    trial: {
      statements: [
        { who: 'manager', text: 'I just manage. I don’t press anything.' },
        { who: 'robes', text: 'We just count. We don’t press anything.' },
        {
          who: 'host',
          text: 'Nobody runs the machine! It runs itself, all day and all night!',
          weak: 'runs itself',
        },
      ],
      bullets: [
        'Every time card is stamped 3:33',
        'The button is always warm',
        'Your employee number is 666',
      ],
      answer: 'The button is always warm',
      miss: {
        who: 'host',
        text: 'Wrong, wrong, wrong! Wobble all you like, little cog. Shoot again!',
      },
      win: [
        { who: 'you', text: 'I’ll shoot that down! The button is always warm.' },
        {
          who: 'you',
          text: 'It’s warm because someone is always pressing it. Every shift, every stage. Me.',
        },
        { who: 'you', text: 'The machine doesn’t run itself. It runs on us. It runs on me.' },
        {
          who: 'host',
          text: 'Puhuhu… correct! And now you know. Does knowing make you want to stop?',
        },
        {
          who: 'narrator',
          text: 'Your hand is still on the button. You didn’t notice when you put it back.',
        },
      ],
    },
    clue: 'The button is warm because someone is always pressing it.',
  },
  {
    id: 'cog',
    n: 10,
    title: 'Cog',
    act: 4,
    unlockLevel: 999,
    bg: 'labyrinth',
    lines: [
      {
        who: 'narrator',
        text: 'The labyrinth is gone. There is only a very long hallway of grills, one for every person.',
      },
      {
        who: 'narrator',
        text: 'At every grill, someone is pressing a button. All of them look tired. All of them look like you.',
      },
      { who: 'mira', text: 'There. Third from the end. That’s my brother. He’s… smiling.' },
      {
        who: 'ketch',
        text: 'Every great machine has one part that thinks it’s the driver. That was you, Cook. It was all of you.',
      },
      {
        who: 'buddy',
        text: 'Isn’t it nice? Nobody has to decide anything. You just keep pressing the button.',
      },
      {
        who: 'narrator',
        text: 'Further down: a fry with a crayon badge, a seed with a full notebook, a rice ball with its monitor on. They wave. They’re so happy to see you. They don’t stop pressing.',
      },
      { who: 'you', text: 'Pip. Sesame. Nori. I kept your spots warm.' },
      { who: 'narrator', text: '999 stages. Three nines. One more turn of the gear.' },
    ],
    choices: [
      {
        label: 'Keep turning',
        reply: [{ who: 'narrator', text: 'The gear turns. It feels like nothing. It always has.' }],
      },
      {
        label: 'Stop turning',
        reply: [
          { who: 'narrator', text: 'Pip looks up. “You stopped? Can… can we stop too?”' },
          { who: 'narrator', text: 'You try. Your hand moves anyway. Habit is a machine too.' },
          { who: 'ketch', text: 'One more stage. Then you choose for real.' },
        ],
      },
    ],
    clue: 'Everyone at every grill is pressing the same button.',
  },
  {
    id: 'consume-another',
    n: 11,
    title: 'Consume Another?',
    act: 4,
    unlockLevel: 1000,
    bg: 'void',
    lines: [
      { who: 'narrator', text: 'You could stop pressing. You could walk out. You could go home.' },
      { who: 'buddy', text: 'But you’d miss the lunch rush.' },
      { who: 'narrator', text: 'The button is warm. It is always warm.' },
      {
        who: 'mira',
        text: 'If you stop, the line stops. And everyone on it is… free? Or gone? I don’t know.',
      },
      { who: 'ketch', text: 'One thousand stages. Every one of them was the same button.' },
      { who: 'narrator', text: 'Choose. (You already have.)' },
    ],
    choices: [
      {
        label: 'Stop pressing',
        reply: [
          {
            who: 'narrator',
            text: 'You take your hand off the button. The lights go out, one by one.',
          },
          {
            who: 'narrator',
            text: 'In the dark, something that sounds like a hundred voices says thank you.',
          },
          {
            who: 'narrator',
            text: 'Then, faintly, a grill hisses back to life. Somebody else has started their first shift.',
          },
          { who: 'narrator', text: 'THE END. Thank you for consuming.' },
        ],
      },
      {
        label: 'Consume another',
        reply: [
          { who: 'narrator', text: 'Of course you do.' },
          { who: 'buddy', text: 'Order up!' },
          { who: 'narrator', text: 'THE END. The lunch rush never ends.' },
        ],
      },
    ],
  },
];

/** The chapter that plays on reaching a level, if any. */
export function chapterForLevel(n: number): Chapter | undefined {
  return CHAPTERS.find((c) => c.unlockLevel === n);
}
