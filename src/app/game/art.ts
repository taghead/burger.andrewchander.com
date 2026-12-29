/**
 * Each stage's art style and music genre, from its reference. Genre-level only: the look
 * of a medium (cel-shaded anime, a 1930s rubber-hose cartoon, 8-bit pixels, PS1 low-poly,
 * ink brush, film noir, comic halftone, neon synthwave, watercolour, 3D CG) and the sound
 * of a genre (eurobeat, chiptune, jazz…). No artwork, characters or melodies are copied.
 */

export type Art =
  | 'model'
  | 'anime'
  | 'toon'
  | 'rubberhose'
  | 'pixel'
  | 'lowpoly'
  | 'ink'
  | 'noir'
  | 'comic'
  | 'neon'
  | 'watercolor';

export type Genre =
  | 'house'
  | 'eurobeat'
  | 'chiptune'
  | 'jazz'
  | 'synthwave'
  | 'metal'
  | 'choir'
  | 'lofi'
  | 'ragtime'
  | 'western'
  | 'horror'
  | 'taiko'
  | 'rock'
  | 'acidjazz'
  | 'adventure'
  | 'twilight'
  | 'monks'
  | 'altmetal'
  | 'groovemetal'
  | 'hiphopfunk'
  | 'gfunk'
  | 'edm'
  | 'hardstyle';

export const ART_NAMES: Record<Art, string> = {
  model: '3D CG',
  anime: 'cel-shaded anime',
  toon: 'cartoon',
  rubberhose: '1930s rubber-hose cartoon',
  pixel: '8-bit pixel art',
  lowpoly: 'PS1-era low-poly',
  ink: 'ink brush',
  noir: 'black-and-white film',
  comic: 'comic-book halftone',
  neon: 'neon synthwave',
  watercolor: 'watercolour',
};

export const GENRE_NAMES: Record<Genre, string> = {
  house: 'house',
  eurobeat: 'eurobeat',
  chiptune: 'chiptune',
  jazz: 'jazz',
  synthwave: 'synthwave',
  metal: 'metal',
  choir: 'choir and orchestra',
  lofi: 'lo-fi',
  ragtime: 'ragtime big band',
  western: 'spaghetti western',
  horror: 'horror ambience',
  taiko: 'taiko and shakuhachi',
  rock: 'anime rock',
  acidjazz: 'acid jazz (Persona vibes)',
  adventure: 'heroic adventure (Zelda vibes)',
  twilight: 'dark fantasy orchestral (Twilight Princess vibes)',
  monks: 'monk chant and drums (Halo vibes)',
  altmetal: 'lurching alt-metal (System of a Down vibes)',
  groovemetal: 'tight groove metal (Prong vibes)',
  hiphopfunk: 'stuttery hip-hop funk (Missy Elliott vibes)',
  gfunk: 'West Coast G-funk (Ice Cube vibes)',
  edm: 'big-room EDM',
  hardstyle: 'hard trance with hype shouts (Scooter vibes)',
};

/** First match wins. */
const ART_RULES: [RegExp, Art][] = [
  [/Cuphead|Steamboat|Popeye|Betty/, 'rubberhose'],
  [
    /Initial D|Trigun|Samurai Champloo|Lupin|Banana Fish|Odd Taxi|Fist of the North Star|^Pokémon$|Cowboy Bebop|Digimon/,
    'anime',
  ],
  [
    /Super Mario Bros|Donkey Kong|Pac-Man|^Tetris$|Space Invaders|Galaga|Asteroids|Pong|Zork|Frogger|Pitfall|Contra|Mega Man|Metroid|Castlevania|EarthBound|Pokémon Red|^The Legend of Zelda$|Undertale|Celeste|Terraria|Minecraft|Shovel Knight|Spelunky|Lemmings|^Elite$|Chrono Trigger|Final Fantasy VI$|Stardew|^DOOM$|Kirby|Street Fighter II|Advance Wars|Fire Emblem|Super Meat Boy|Balatro|Vampire Survivors|Into the Breach|Papers|Braid|Hotline/,
    'pixel',
  ],
  [
    /Final Fantasy VII|Metal Gear Solid|^Resident Evil$|^Silent Hill|Ocarina|Majora|Super Mario 64|Star Fox|GoldenEye|Tony Hawk|^Quake$|^Half-Life$|Shenmue|Morrowind|Mortal Kombat|Tekken|Super Mario Kart|Diablo II|Thief|System Shock|Myst|Grim Fandango|Final Fantasy X$|Five Nights/,
    'lowpoly',
  ],
  [
    /Okami|Vagabond|Hollow Knight|Mushishi|Sekiro|Mononoke \(series\)|Witch Hat|Return of the Blossoming/,
    'ink',
  ],
  [
    /Casablanca|Rear Window|Vertigo|North by Northwest|12 Angry Men|Seven Samurai|Rashomon|Yojimbo|Ikiru|Raging Bull|^Limbo$|^Inside$|Return of the Obra Dinn|Memento|The Usual Suspects|Fargo|No Country|Monster$/,
    'noir',
  ],
  [
    /Spider-Verse|Jet Set Radio|Persona 5|Spider-Man|Batman|One-Punch|JoJo|Steel Ball|Disco Elysium|Dandadan/,
    'comic',
  ],
  [
    /OutRun|Blade Runner|Akira|Ghost in the Shell|Serial Experiments Lain|The Matrix|Rez|Tetris Effect|F-Zero|Wipeout|Vice City|Terminator|Stranger Things|Back to the Future|Deus Ex|Psycho-Pass|Cyber|Tron|Dark Knight/,
    'neon',
  ],
  [
    /Spirited Away|Totoro|Howl|Kiki|Castle in the Sky|Nausicaä|Princess Mononoke|Aria|Violet Evergarden|Your Name|A Silent Voice|Frieren|March Comes|Clannad|Yuru Camp|Journey|^Ico$|Shadow of the Colossus|Amélie|Cinema Paradiso|La La Land|Land of the Lustrous|Yotsuba|Starting Over as a Tree|Fruits Basket/,
    'watercolor',
  ],
  [
    /Twilight Princess|Toy Story|WALL-E|^Up$|Finding Nemo|Monsters, Inc|Ratatouille|Inside Out|Coco|Shrek|How to Train|The Lion King|Beauty and the Beast|Halo|Mass Effect|Gears|Titanfall|Overwatch|Fortnite|Rocket League|Gran Turismo|Uncharted|The Last of Us|God of War|Witcher|Red Dead|Grand Theft Auto|Death Stranding|Hitman|Splinter|Counter-Strike|Call of Duty|BioShock|Portal|Half-Life 2|Left 4 Dead|Subnautica|Outer Wilds|Assassin|Fallout|Skyrim|Oblivion|Elden Ring|Dark Souls|Bloodborne|Demon's Souls|Nier|Kingdom Hearts|StarCraft|Warcraft|League of Legends|Dota|Super Smash|Splatoon|Interstellar|Gravity|Jurassic|Avatar|Alien|2001|Star Wars|Empire Strikes|Inception|Mad Max|Edge of Tomorrow|Burnout|Need for Speed|Prince of Persia|Dishonored|Civilization|SimCity|The Sims|Age of Empires|Guitar Hero|Dance Dance|Sonic/,
    'model',
  ],
  [
    /Pikmin|Animal Crossing|Katamari|Untitled Goose|Overcooked|Cooking Mama|Diner Dash|Rhythm Heaven|WarioWare|Monkey Island|Day of the Tentacle|Crayon Shin-chan|Doraemon|Among Us|Super Mario|Grand Budapest|Monty Python|Wizard of Oz|Groundhog|Big Lebowski|Shrek|Lucky Star|Nichijou|Azumanga/,
    'toon',
  ],
];

const GENRE_RULES: [RegExp, Genre][] = [
  [/Twilight Princess/, 'twilight'],
  [/^Halo$|Halo \d/, 'monks'],
  [/Persona/, 'acidjazz'],
  [
    /^The Legend of Zelda$|Ocarina|Breath of the Wild|Majora|Zelda|Kingdom Hearts|Chrono Trigger|Secret of Mana/,
    'adventure',
  ],
  [
    /Chainsaw Man|Dorohedoro|Mob Psycho|Dandadan|Tokyo Ghoul|Parasyte|Fire Force|Hellsing/,
    'altmetal',
  ],
  [/Gears|Mad Max|^Quake$|Goblin Slayer|Vinland|Fist of the North Star|Kaiju/, 'groovemetal'],
  [
    /Jet Set Radio|Spider-Verse|Splatoon|WarioWare|Rhythm Heaven|Ping Pong|Bocchi|Space Invaders/,
    'hiphopfunk',
  ],
  [
    /Grand Theft Auto: San|Grand Theft Auto V|Odd Taxi|Big Lebowski|Taxi Driver|Heat$|Crazy Taxi|Tony Hawk/,
    'gfunk',
  ],
  [
    /Rez|Tetris Effect|Fortnite|Rocket League|Overwatch|Sword Art|Among Us|Tron|Balatro|Vampire Survivors|League of Legends|Dota|Counter-Strike|Titanfall|Ready Player|Wreck/,
    'edm',
  ],
  [
    /Dance Dance|F-Zero|Burnout|Sonic|Tekken|Super Meat Boy|Need for Speed|Wipeout|Crazy Frog/,
    'hardstyle',
  ],
  [
    /Initial D|Mario Kart|Burnout|Need for Speed|Sonic|Ridge|Gran Turismo|Rocket League/,
    'eurobeat',
  ],
  [
    /Cuphead|Day of the Tentacle|Grand Budapest|Monkey Island|Steamboat|Crayon|Doraemon|Diner Dash|Cooking Mama/,
    'ragtime',
  ],
  [
    /Good, the Bad|Once Upon a Time in the West|Fistful|Unforgiven|Red Dead|Trigun|New Vegas|^Fallout$|Steel Ball|No Country|There Will Be Blood|Kill Bill|Pulp Fiction|Reservoir|Once Upon a Time in Hollywood|Fist of the North Star|Banana Fish/,
    'western',
  ],
  [
    /Silent Hill|Resident Evil$|Corpse Party|Higurashi|^Another$|Uzumaki|Tomie|Five Nights|The Shining|The Thing|^Alien$|Sixth Sense|Shutter Island|Black Swan|Perfect Blue|Parasyte|Tokyo Ghoul|Promised Neverland|Thief|System Shock|^Inside$|^Limbo$|Twin Peaks|X-Files|Made in Abyss|Dorohedoro|Monster$|Erased|Madoka|GANTZ|Squid Game|Shadow Slave/,
    'horror',
  ],
  [
    /^DOOM$|^Quake$|Berserk|Mad Max|Gears|Mortal Kombat|Chainsaw Man|Hellsing|Goblin Slayer|Diablo|Devil|Vinland|God of War|Mr Devourer/,
    'metal',
  ],
  [
    /Seven Samurai|Yojimbo|^Ran$|Sekiro|Rurouni|Vagabond|Demon Slayer|Okami|Enter the Dragon|Naruto|^Kingdom$|Samurai|Rashomon|Mononoke \(series\)|Hell's Paradise|Return of the Blossoming|Murim|Nano Machine|Absolute Regression|Apothecary|Fate\/Zero|Shogun/,
    'taiko',
  ],
  [
    /Elden Ring|Dark Souls|Bloodborne|Demon's Souls|Attack on Titan|Evangelion|Lord of the Rings|Gladiator|^Halo$|Shadow of the Colossus|Hollow Knight|Legend of the Galactic|2001|Interstellar|Star Wars|Empire Strikes|Princess Mononoke|Nausicaä|Castle in the Sky|Death Note|Fullmetal|Frieren|Solo Leveling|Tower of God|Beginning After|Omniscient|Tower Dungeon|Dungeon Odyssey|Nier|Kingdom Hearts|Final Fantasy|Skyrim|Oblivion|Morrowind|Witcher|Journey|Majora|Ocarina|^The Legend of Zelda$|Breath of the Wild|Raiders|Indiana|Jurassic|Lion King|Pan's Labyrinth|Gravity|Mass Effect|Macross|Yamato|Gundam|Saga of Tanya/,
    'choir',
  ],
  [
    /Cowboy Bebop|Persona|Lupin|Casablanca|Grim Fandango|La La Land|Whiplash|Ace Attorney|Detective Conan|Rear Window|Vertigo|North by Northwest|Heat|Taxi Driver|Catherine|Bebop|Godfather|Goodfellas|Usual Suspects|Disco Elysium|Obra Dinn|Her Story|Odd Taxi|Baccano|Durarara|Spy x Family|Apothecary|Monogatari|Batman|Dark Knight|Grand Theft Auto: San|Ratatouille|Amélie|Cinema Paradiso/,
    'jazz',
  ],
  [
    /OutRun|Blade Runner|Akira|Ghost in the Shell|Serial Experiments Lain|The Matrix|Rez|Tetris Effect|F-Zero|Wipeout|Vice City|Terminator|Stranger Things|Back to the Future|Deus Ex|Psycho-Pass|Tron|Paprika|Hotline|Steins;Gate|Inception|Edge of Tomorrow|Her$|Eternal Sunshine|Donnie Darko|Drive|Sword Art|Code Geass|Halo 3|Titanfall|Overwatch|Star Fox|Elite|Asteroids|Space Invaders|Galaga/,
    'synthwave',
  ],
  [
    /Super Mario|Donkey Kong|Pac-Man|^Tetris$|Pong|Zork|Frogger|Pitfall|Contra|Mega Man|Metroid|Castlevania|EarthBound|Pokémon|Undertale|Celeste|Terraria|Minecraft|Shovel Knight|Spelunky|Lemmings|Chrono Trigger|Kirby|Street Fighter|Advance Wars|Fire Emblem|Super Meat Boy|Balatro|Vampire Survivors|Into the Breach|Braid|WarioWare|Rhythm Heaven|Digimon/,
    'chiptune',
  ],
  [
    /Yuru Camp|K-On|Yotsuba|Nichijou|Azumanga|Lucky Star|Animal Crossing|Stardew|Totoro|Kiki|Samurai Champloo|Aria|Mushishi|March Comes|Violet|Clannad|Silent Voice|Your Name|Toradora|Fruits Basket|Haruhi|Spirited Away|Howl|Whisper|Starting Over|Witch Hat|Land of the Lustrous|Mob Psycho|Ouran|Cardcaptor|Bocchi|Slice|Up$|Coco|Inside Out|WALL-E|Pikmin|Katamari|Untitled Goose|Outer Wilds|Subnautica|Myst|Groundhog|Amélie|Stand by Me|Good Will|Truman|Intouchables|Ikiru|Cinema/,
    'lofi',
  ],
  [
    /Hunter|Jujutsu|My Hero|Black Clover|Bleach|One Piece|Dragon Ball|Haikyuu|Blue Lock|Slam Dunk|Hajime|Gurren|Fire Force|Kaiju|JoJo|Yu Yu|Sailor Moon|Guitar Hero|Tony Hawk|Jet Set|Hajime|Rocky|Kill la Kill|Fist|Gintama|Kaguya|Ping Pong|Revolutionary|Blue|Splatoon|Super Smash|Tekken|Yu-Gi-Oh|Beyblade|Overcooked|Spider|One-Punch|Dandadan|Oshi no Ko|Re:Zero|Mushoku|Delicious|Kingdom|Black|Demon/,
    'rock',
  ],
];

export interface Style {
  art: Art;
  genre: Genre;
}

const BASE_ART: Record<string, Art> = {
  grill: 'toon',
  drive: 'model',
  desk: 'anime',
  dungeon: 'anime',
  cockpit: 'anime',
};

/** A reference's art style and music genre. */
export function styleFor(work: string, base: string): Style {
  const art = ART_RULES.find(([re]) => re.test(work))?.[1] ?? BASE_ART[base] ?? 'anime';
  const genre = GENRE_RULES.find(([re]) => re.test(work))?.[1] ?? 'house';
  return { art, genre };
}

/** WebGL shader index for each art style. */
export const ART_INDEX: Record<Art, number> = {
  model: 0,
  anime: 1,
  toon: 2,
  rubberhose: 3,
  pixel: 4,
  lowpoly: 5,
  ink: 6,
  noir: 7,
  comic: 8,
  neon: 9,
  watercolor: 10,
};

/** Styles drawn with black outlines. */
export const OUTLINED = new Set<Art>(['anime', 'toon', 'rubberhose', 'ink', 'comic', 'noir']);
