/**
 * The reference themes for the generated stages (every stage gets the next one, so
 * each recurs two or three times across the 1000). Drawn from the IMDb Top 250, the most-cited "best games ever" lists and the
 * MyAnimeList top chart, plus manhwa/manga from the reading list. Premise-level only:
 * no spoilers, no characters drawn, parody taglines. Left out on purpose: films about
 * real atrocities, and anything political.
 *
 * Each line: work | premise | scene (g grill, d drive, k desk, u dungeon, c cockpit) |
 * motif | place | tagline
 */
const RAW = String.raw`
Fullmetal Alchemist: Brotherhood|equivalent exchange, two brothers and alchemy|u|⚗️|Equivalent Exchange Grill|To make a burger, something of equal value must be lost.
Steins;Gate|a microwave that texts the past, a self-styled mad scientist|k|📟|Future Gadget Lab Kitchen|El. Psy. Burgerroo.
Frieren: Beyond Journey's End|an elf mage, long after the adventure ended|u|💐|Elf Mage's Campfire|A thousand years is a short lunch break.
Hunter x Hunter|the Hunter Exam, Nen|u|🃏|Hunter Exam Canteen|Pass the exam. Then pass the ketchup.
Gintama|a samurai odd-jobs crew in an alien-occupied Edo, endless parody|g|🍓|Odd Jobs Diner|We'll do anything. Including lunch.
Attack on Titan|walls, giants outside, the Survey Corps|u|🧱|Wall Rose Mess Hall|Dedicate your bun!
Legend of the Galactic Heroes|two brilliant fleet commanders on opposite sides|c|🚀|Fleet Flagship Galley|A space opera of sandwiches.
Monster|a surgeon whose choice comes back years later|k|🩺|Night Ward Cafeteria|The burger you saved remembers you.
Clannad|a boy, a girl and a school drama club, dango|k|🍡|School Drama Club Kitchen|Big dango family, big burger family.
Code Geass|a power of absolute command, a masked rebel|c|👁️|Masked Rebel's Kitchen|I command you: eat this burger.
Vinland Saga|Vikings, a boy chasing revenge, then something more|u|🪓|Longship Galley|You have no enemies. Only burgers.
Kingdom|an orphan who dreams of being a great general|u|🏯|War Camp Kitchen|Heavenly general of the grill.
Mob Psycho 100|a quiet psychic boy and his conman mentor|k|💯|Spirits and Such Consultation Office|Burger levels: 100%.
Haikyuu!!|a short kid who wants to fly on a volleyball court|g|🏐|Gym Snack Bar|Fly! (to the drive-thru)
Hajime no Ippo|a bullied boy finds boxing|u|🥊|Boxing Gym Grill|Strength? Ask the patty.
Violet Evergarden|a former soldier learns to write letters about feelings|k|✉️|Auto Memory Doll Office|I'll write a letter to the burger.
Your Name|two strangers swap bodies across the country|d|☄️|Comet-Watching Café|What's your name? (Burger.)
Spirited Away|a girl in a bathhouse for spirits|g|🏮|Spirit Bathhouse Kitchen|Don't eat the spirits' food. (Burgers are fine.)
Cowboy Bebop|bounty hunters in space, jazz|c|🎷|Bebop Galley|See you, space burger.
Bocchi the Rock!|an anxious guitarist joins a band|k|🎸|Live House Bar|Socially anxious. Burger-ready.
Monogatari|a boy, aberrations, very fast dialogue|k|🌀|Abandoned Cram School|I don't know everything. I just know burgers.
A Silent Voice|a former bully tries to make amends|k|🤟|Riverside Bakery|Say sorry with a burger.
Demon Slayer|a boy with a sword, breathing styles|u|🌊|Breathing Style Grill|Total concentration: grilling.
Jujutsu Kaisen|cursed energy, a school for sorcerers|u|🤞|Jujutsu High Kitchen|Domain expansion: Infinite Grill.
Chainsaw Man|a broke boy with a chainsaw devil dog|u|🪚|Public Safety Snack Bar|He just wants a burger with jam on it.
One Piece|a rubber pirate wants to be king of the pirates|c|🏴‍☠️|Pirate Ship Galley|I'm gonna be King of the Burgers!
Naruto|a loud ninja wants to be Hokage|u|🍥|Ramen Stand (Burger Night)|Believe it! (In burgers.)
Dragon Ball|seven wish balls, power levels|u|🐉|Turtle Hermit Grill|It's over 9,000 calories!
Death Note|a notebook, a genius detective|k|📓|Detective's Sugar Café|I'll take a burger… and eat it!
Fate/Zero|a war of summoned heroes for a grail|u|🏆|Grail War Kitchen|Are you my grill master?
Made in Abyss|a girl descends into a vast pit|u|🕳️|Abyss Rim Orphanage Kitchen|The deeper the pit, the bigger the burger.
Mushishi|a wanderer who studies strange life forms|d|🍃|Mountain Path Teahouse|Some burgers are older than people.
March Comes in Like a Lion|a teen shogi pro, a warm family next door|k|♟️|Shogi Hall Café|Your move. Your burger.
Kaguya-sama: Love is War|two student council geniuses refuse to confess|k|💘|Student Council Room|Today's battle: who orders first.
Odd Taxi|a walrus taxi driver overhears too much|d|🚕|Night Taxi Rank|The meter's running on this burger.
Ping Pong the Animation|two friends, table tennis, talent|g|🏓|Ping Pong Club Kiosk|The hero appears. (Order 23.)
Neon Genesis Evangelion|hex alerts, sync ratios, "get in the robot"|c|⬡|Entry Plug Diner|Get in the burger.
Berserk|the Black Swordsman, a sword too big to be called a sword|u|⚔️|Iron Slab Steakhouse|Struggle. Then eat.
Serial Experiments Lain|"present day, present time", the Wired|k|📡|Wired Late-Night Desk|Present day. Present burger.
Bleach|Soul Reapers, Bankai, Getsuga Tenshō|u|🌙|Soul Reaper Snack Bar|Getsuga… Bunsho!
Spy x Family|a spy, an assassin and a telepath pretend to be a family|g|🥜|Forger Family Kitchen|Waku waku! Burgers!
Dandadan|aliens, ghosts and a lost pair of… possessions|u|👽|Haunted Tunnel Snack Bar|Do you believe in burgers?
Oshi no Ko|showbiz, idols, cameras everywhere|k|⭐|Idol Agency Green Room|The burger is a lie. A beautiful one.
The Apothecary Diaries|a palace herbalist who solves mysteries|k|🌿|Inner Palace Herb Kitchen|Poison? No, just too much mustard.
Delicious in Dungeon|adventurers cook the monsters they meet|u|🍲|Dungeon Mess Kit|Monster burger, medium rare.
Mushoku Tensei|a reborn boy learns magic from the start|u|🪄|Village Mage's Kitchen|This time, I'll grill seriously.
Re:Zero|a boy who returns to a checkpoint each time it goes wrong|u|🔁|Mansion Kitchen (Again)|From zero: one more burger.
Sword Art Online|players trapped inside a VR game|c|🗡️|Floor One Tavern|Link start! (To the fryer.)
Tokyo Ghoul|a student who can only eat one kind of thing|k|☕|Ghoul Café|What's 1,000 minus 7? A burger.
Steel Ball Run (JoJo)|a horse race across America, bizarre powers|d|🐎|Desert Race Checkpoint|Is that a JoJo reference? (It's a burger.)
JoJo's Bizarre Adventure|a family line, stands, dramatic poses|u|💪|Bizarre Pose Diner|ORA ORA ORA (order order order)!
Gurren Lagann|drill robots breaking through the heavens|c|🌀|Drill Hangar Galley|Who the heck do you think I am? (Hungry.)
Mobile Suit Gundam|teen pilots in giant mobile suits|c|🤖|Colony Hangar Galley|Burger, launching!
Ghost in the Shell|a cyborg agent, the net, a ghost in the machine|k|🧠|Section 9 Break Room|Is my burger real if I can't tell?
Akira|a neo city, bikes, psychic power|d|🏍️|Neo City Night Diner|Burgerrrr! (Echoes down the highway.)
Perfect Blue|a pop idol becomes an actress, reality slips|k|🪞|Idol Fan Room|Who's really grilling?
Paprika|a device that lets therapists enter dreams|k|🎏|Dream Parade Kitchen|The parade is just burgers.
Princess Mononoke|a cursed prince, the forest spirit|u|🐺|Iron Town Kitchen|See with eyes unclouded by ketchup.
My Neighbor Totoro|two sisters and a big forest spirit|g|🌳|Countryside Kitchen|Wait for the cat bus. Eat a bun.
Howl's Moving Castle|a walking castle, a cursed hatter|g|🏰|Moving Castle Hearth|The fire demon grills for you.
Castle in the Sky|a floating city, a crystal pendant|c|💠|Air Pirate Galley|Bal… burger.
Nausicaä of the Valley of the Wind|a princess, a toxic jungle, giant insects|c|🪲|Valley Windmill Kitchen|Fly to the burger on the wind.
Kiki's Delivery Service|a young witch starts a delivery business|d|🧹|Bakery Delivery Run|Burger delivery, by broom.
Mononoke (series)|a medicine seller exorcises spirits by Form, Truth and Reason|k|🔔|Sealed Room Kitchen|Tell me its Form, Truth and Reason.
Trigun|a gunman with a huge bounty and a love of donuts|d|🍩|Desert Town Saloon|Love and peace (and burgers)!
Samurai Champloo|two swordsmen, a girl, hip hop|d|🎧|Roadside Dumpling Stand|Find the samurai who smells of burgers.
Hellsing|an ancient monster working for the good guys|u|🧛|Manor Kitchen|Search and grill.
Fire Force|firefighters fight spontaneous flames|u|🧯|Fire Station Kitchen|Latom. (Grill on.)
My Hero Academia|a quirkless kid at a hero school|u|🦸|Hero Course Cafeteria|Plus ultra (cheese)!
Black Clover|a boy with no magic in a world of magic|u|🍀|Black Bull Base Kitchen|Never giving up is my magic.
Fruits Basket|a family that turns into zodiac animals|g|🍙|Riceball Kitchen|Twelve zodiac animals, thirteen burgers.
Toradora!|a tiny tiger and a gentle guy with scary eyes|k|🐯|Palm-Top Tiger Kitchen|Tiger and dragon, burger and fries.
Erased|a man rewinds time before tragedy|k|⏱️|Revival Room|Rewind. Order again.
Psycho-Pass|a society scanned for criminal potential|k|🔫|Inspector Lounge|Your burger coefficient is within range.
Puella Magi Madoka Magica|a cute creature offers a wish and a contract|u|💗|Witch's Labyrinth Café|Make a contract and become a burger.
Higurashi: When They Cry|a peaceful village festival, something wrong|k|🪓|Village Festival Stall|Uso da! (It's a burger.)
Another|a cursed class, an empty desk|k|🪑|Class 3-3 Classroom|Ignore the burger that isn't there.
The Promised Neverland|orphans in a perfect, too-perfect home|g|🔢|Orphanage Kitchen|Escape before dinner.
Parasyte|a parasite takes over a teen's right hand|k|✋|Right-Hand Kitchen|My hand is hungry.
Banana Fish|a gang leader in New York and a photographer|d|🍌|Downtown Diner|Banana fish burger. Don't ask.
Dorohedoro|a lizard-headed man searches for his face|u|🥟|Hole Dumpling Shop|Gyoza first. Then burgers.
Land of the Lustrous|gem people on a beach, moon visitors|u|💎|Gem School Kitchen|Hard, shiny, slightly cracked bun.
Aria the Animation|gondoliers on a terraformed Mars|d|🛶|Neo-Venezia Café|A gentle burger.
Yuru Camp|girls camping in winter|d|⛺|Lakeside Campground Grill|Comfy camp burgers.
K-On!|a high school light music club drinks tea|k|🍰|Light Music Club Room|After school burger time.
Nichijou|completely ordinary days, completely unhinged|g|🦌|Ordinary Kitchen|An ordinary day. A deer. A burger.
Azumanga Daioh|a high school year, one strange afternoon at a time|k|🐈|School Rooftop|Oh my gah! A burger!
The Melancholy of Haruhi Suzumiya|a girl who wants aliens, time travellers and espers|k|📼|SOS Brigade Room|Bring me aliens and burgers.
Lucky Star|four girls talk about nothing (and cornets)|k|🍫|Classroom Lunch Break|Which end of a burger do you eat first?
Ouran High School Host Club|a scholarship student joins a host club|k|🌹|Host Club Music Room|Welcome! (Commoner's burgers.)
Sailor Moon|magical girls, moon power|u|🌙|Crown Arcade Café|In the name of the moon, I'll grill you!
Cardcaptor Sakura|a girl captures magic cards|k|🃏|Sakura's Kitchen|Release! Burger!
Revolutionary Girl Utena|a girl who wants to be a prince, a rose duel|u|🌹|Rose Duel Arena|Grant me the power to grill the world!
Fist of the North Star|a martial artist in a wasteland|d|✊|Wasteland Kitchen|You are already eaten.
Rurouni Kenshin|a wanderer with a reverse-blade sword|u|🗡️|Akabeko Restaurant|Oro? (A burger.)
Yu Yu Hakusho|a delinquent becomes a spirit detective|u|👉|Spirit Detective Office|Spirit gun: burger!
Yu-Gi-Oh!|card games decide everything|k|🔺|Card Shop Counter|It's time to d-d-d-dine!
Pokémon|catching, training and friendship|d|⚡|Pokémon Centre Kitchen|Gotta eat 'em all.
Digimon Adventure|kids pulled into a digital world|c|🦖|Digital World Campfire|Digi-burger digivolve!
Initial D|night-time mountain drifting, tofu deliveries at dawn|d|🏔️|Mountain Pass Delivery|Eurobeat intensifies.
Goblin Slayer|only goblins, always in armour|u|🪖|Goblin Cave Kitchen|Only goblins. And burgers.
GANTZ|a black sphere, points, a time limit|k|⚫|Black Sphere Room|You have died. Order now.
The Saga of Tanya the Evil|a tiny, efficient officer|c|✈️|Front-Line Field Kitchen|Efficiency, served hot.
One-Punch Man|one punch and done|g|👊|Hero Association Canteen|One press. Done.
Yotsuba&!|boundless enthusiasm for ordinary things|g|☀️|Backyard Grill|Burgers! Burgers are great!
So I'm a Spider, So What?|reborn as a spider in a labyrinth|u|🕸️|Great Labyrinth Larder|So I'm a burger. So what?
Solo Leveling|the weakest hunter gets a mysterious system|u|🗝️|Gate Hunter Canteen|Arise. (Lunch.)
Tower of God|a boy climbs a tower to find a friend|u|🗼|Tower Floor Kitchen|What's on the top floor? A burger.
The Beginning After the End|a king reborn into a world of magic|u|👑|Reborn King's Kitchen|Second life, second burger.
Omniscient Reader's Viewpoint|the only reader of a novel watches it come true|k|📖|Subway Platform Kiosk|I've read this burger before.
Return of the Blossoming Blade|the broke Mount Hua Sect's plum blossom sword|u|🌸|Mount Hua Kitchen|Our buns bloom.
Nano Machine|nanomachines inside the hero|c|🧬|Nanomachine Galley|Seasoned by nanomachines.
Murim Login|logging in to a martial world|k|🎮|Murim Login Booth|[Logged in] Hidden quest: eat.
Absolute Regression|going back, and doing it again|k|⏪|Regression Room|Same burger. New you.
Shadow Slave|the Nightmare Spell, the Dream Realm|u|🌑|Dream Realm Kitchen|[You have been chosen… for lunch.]
Tower Dungeon|climbing floor by floor|u|🧗|Tower Dungeon Camp|One floor at a time.
Dungeon Odyssey|a hunter levels up through the depths|u|🧭|Depths Diner|Deeper. Hungrier.
Starting Over as a Tree|reborn as a tree, levelling slowly|g|🌳|Thousand-Year Grove Grill|Grown, not grilled.
SSS-Class Suicide Hunter|respawning and copying skills|k|🔁|Respawn Kitchen|Respawn included.
Mr Devourer, Please Act Like a Final Boss|acting the part of the final boss|c|😈|Final Boss Throne Grill|Act like a final boss. Eat like one.
Vagabond|a young swordsman wanders medieval Japan|u|🎋|Mountain Temple Kitchen|The way of the spatula.
Slam Dunk|a delinquent joins the basketball team|g|🏀|Gym Burger Stand|Left hand just supports (the bun).
Blue Lock|a prison-like school for strikers|k|⚽|Blue Lock Cafeteria|Be the egoist of the grill.
Kaiju No. 8|a cleaner becomes a kaiju|u|🦕|Kaiju Clean-up Canteen|Kaiju-sized burger, number 8.
Hell's Paradise|a ninja on an island of strange beauty|u|🏝️|Island Shrine Kitchen|Paradise has a grill.
Witch Hat Atelier|magic is drawn, not spoken|k|🖋️|Witch's Atelier|Draw the burger sigil. (Just a circle.)
Pluto|robots, detectives, a mystery|k|🤖|Robot Detective's Office|Can a robot taste a burger?
20th Century Boys|a childhood secret base, a symbol, a mystery|k|☝️|Secret Base Kitchen|Remember the burger from 1969?
Uzumaki|a town obsessed with spirals|d|🌀|Spiral Town Diner|Everything is spirals. Including the patty.
Junji Ito's Tomie|a girl who keeps coming back|k|💋|School Lounge|She'll come back for seconds.
Doraemon|a robot cat with a pocket of gadgets|g|🔔|Living Room Kitchen|Anywhere Door to the drive-thru.
Crayon Shin-chan|a cheeky five-year-old|g|🐘|Family Kitchen|Action Kamen eats burgers!
Detective Conan|a teen detective shrunk to a child|k|🔍|Detective Agency Café|There is only one truth: burgers.
Lupin III|a gentleman thief|d|🎩|Getaway Car|He stole the burger. And your heart.
Astro Boy|a robot boy with a heart|c|🦾|Science Ministry Canteen|100,000 horsepower of appetite.
Space Battleship Yamato|a ship sets out across the galaxy|c|⚓|Battleship Mess Deck|Wave motion grill, fire!
Macross|a giant ship, transforming fighters, songs|c|🎤|Bridge Bunny Café|Do you remember burgers?
Planetes|space debris collectors|c|🛰️|Orbital Debris Station Kitchen|Even burgers become debris.
Halo|"Finish the fight", recharging shields, ring worlds|c|🪐|Ringworld Drive-Thru|Finish the fight. With fries.
The Legend of Zelda|"It's dangerous to go alone", rupees, pots|u|💎|Ancient Shrine Grill|It's dangerous to grill alone. Take this.
Ocarina of Time|a boy, a fairy, a time-travelling song|u|🎶|Temple of Time Kitchen|Hey! Listen! (Order up.)
Breath of the Wild|wake up, climb everything, cook|u|🍳|Cooking Pot Camp|You made: Hearty Burger.
Majora's Mask|three days before the moon falls|u|🌕|Clock Town Kitchen|Dawn of the first burger. 72 hours remain.
The Legend of Zelda: Twilight Princess|a hero who turns into a wolf, a realm of twilight|u|🐺|Twilight Realm Kitchen|Listen! The twilight is hungry.
The Elder Scrolls V: Skyrim|cheese wheels, an arrow to the knee|u|🧀|Mead Hall Kitchen|I used to eat salad. Then I took a burger to the knee.
Oblivion|gates of fire, a cheerful guard|u|🔥|Imperial City Tavern|Stop right there, criminal burger!
Morrowind|cliff racers, a strange island|u|🍄|Mushroom Tower Kitchen|N'wah, where's my burger?
Danganronpa|class trials, truth bullets, a cruel mascot host|k|🩷|Class Trial Café|No, that's a burger!
Corpse Party|a friendship charm, an old school after dark|k|✂️|After-Hours Classroom|Everyone keeps a piece.
Master Detective Archives: RAIN CODE|a detective with no memory, a death-god partner, mystery labyrinths|k|☔|Rainy City Detective Agency|Solve the mystery. The rain never stops.
Ace Attorney|"Objection!", courtroom drama|k|📛|Courtroom Cafeteria|Objection! That's a burger!
Zero Escape|nine people, nine doors|k|🚪|Door Nine Kitchen|Find the door marked burger.
Persona 5|thieves of hearts, a cat, a café|k|🎭|Attic Café|Take your burger!
Persona 4|the Midnight Channel, a rainy small town|k|📺|Midnight Channel Kitchen|Tonight on the Midnight Channel: burgers.
Persona 3|a hidden hour after midnight|k|🕛|Dark Hour Dorm Kitchen|Memento mori. Memento burger.
Final Fantasy VII|a mercenary, a reactor, a giant sword|u|🌋|Reactor Café|Let's mosey. To lunch.
Final Fantasy VI|an opera, magitek, a ragtag crew|u|🎼|Opera House Snack Bar|Burger and the opera.
Final Fantasy X|a summoner's pilgrimage, a sport played underwater|u|🌊|Blitzball Stadium Kiosk|Listen to my burger.
Chrono Trigger|a time-travelling crew, a fair|u|⏰|End of Time Kitchen|The burger at the end of time.
EarthBound|a boy, a baseball bat, suburban weirdness|g|🎒|Burglin Park Grill|You feel a burger coming on.
Undertale|nobody has to get hurt|u|💛|Snowdin Grill|You are filled with burger.
Hollow Knight|a tiny knight in a ruined bug kingdom|u|🪲|Dirtmouth Kitchen|A small bun in a vast kingdom.
Celeste|climbing a mountain, one strawberry at a time|u|🍓|Summit Cafe|Just breathe. Then eat.
Hades|escaping the underworld, again and again|u|🔱|Underworld Lounge|Run it back. Order it back.
Stardew Valley|a farm inherited from grandpa|g|🐔|Farm Kitchen|Day 1. You found a burger.
Minecraft|blocks, a creeper, crafting|g|🟩|Crafting Table Kitchen|Crafting recipe: burger.
Terraria|digging down, boss after boss|u|⛏️|Underground Cabin Kitchen|The burger has awoken!
Super Mario Bros.|another castle, warp pipes, mushrooms|g|🍄|Another Castle Cookhouse|Your burger is in another castle.
Super Mario 64|paintings that lead to worlds|g|⭐|Castle Painting Kitchen|Here we go! (To lunch.)
Super Mario Kart|go-karts, shells, rainbow roads|d|🍌|Rainbow Road Drive-Thru|Blue shell incoming (to the fryer).
Sonic the Hedgehog|gotta go fast, rings|d|💍|Green Hill Drive-Thru|Gotta grill fast.
Donkey Kong|barrels down a girder|g|🛢️|Construction Site Lunch Wagon|Barrel of burgers incoming.
Pac-Man|dots, ghosts, power pellets|g|🟡|Maze Diner|Waka waka (chomp chomp).
Tetris|falling blocks, line clears|k|🟦|Line Clear Café|Clear four lines. Eat four burgers.
Space Invaders|rows of aliens marching down|c|👾|Arcade Snack Bar|They're coming (to the drive-thru).
Street Fighter II|"Hadouken!", world warriors|u|🔥|World Warrior Diner|Hadou-burger!
Mortal Kombat|"Finish him!" (with ketchup)|u|🐉|Tournament Island Grill|Finish him… (the burger).
Tekken|a fighting tournament, a family feud|u|🥋|Iron Fist Cafeteria|Get ready for the next lunch.
Pokémon Red and Blue|a starter, a rival, eight gyms|d|🎒|Route 1 Rest Stop|A wild BURGER appeared!
Metroid|a bounty hunter in a power suit, upgrades|u|🛸|Planet Zebes Canteen|The last burger is in captivity.
Castlevania: Symphony of the Night|a dark castle, a miserable pile of secrets|u|🦇|Dracula's Castle Kitchen|What is a burger? A miserable little pile of patties.
Metal Gear Solid|cardboard boxes, codec calls|k|❗|Cardboard Box Bistro|Burger? BURGER?! BURGEERRR!
Silent Hill|a fog-filled town, sirens|d|🌫️|Foggy Town Diner|The fog never lifts. The grill never cools.
Silent Hill 2|a letter, a lake town, fog|d|💌|Lakeside Motel Grill|In my restless dreams, I see that burger.
Resident Evil|a mansion, herbs, typewriters|u|🌿|Mansion Kitchen|You got a burger. Save it?
Resident Evil 4|a village, a merchant, "what're ya buyin'?"|u|🪙|Merchant's Stall|What're ya buyin'? (A burger.)
DOOM|"Rip and tear", demons, metal|u|😈|Demon Diner|Rip and tear (the wrapper).
Quake|fast shooters, strange runes|u|🔺|Slipgate Kitchen|Burger, quad damage.
Half-Life|a physicist with a crowbar|k|🔧|Lab Break Room|Rise and shine, Mr. Burger.
Half-Life 2|a city under watch, a gravity gun|d|🧲|City 17 Diner|Pick up that burger.
Portal|"The cake is a lie", test chambers|k|🎂|Test Chamber Kitchen|The burger is not a lie.
Portal 2|a potato, a test facility waking up|k|🥔|Enrichment Centre Canteen|Burgers. For science.
BioShock|an underwater city, "would you kindly"|c|🐋|Underwater City Diner|Would you kindly eat this burger?
Fallout|"War never changes", vaults|d|☢️|Vault Door Cafeteria|War never changes. Burgers do.
Fallout: New Vegas|a courier, a desert strip|d|🎰|Desert Strip Diner|The game was rigged from the start (the burger wasn't).
Mass Effect|a starship captain, a galaxy of species|c|🌌|Normandy Mess|I'm Commander Burger, and this is my favourite burger on the Citadel.
Star Wars: Knights of the Old Republic|a Jedi and a twist-free ship crew|c|🌟|Ebon Hawk Galley|Meatbag, er, burger.
Dark Souls|bonfires, "Praise the sun", dying a lot|u|🔥|Bonfire Grill|Praise the patty.
Bloodborne|a city of hunters, the night of the hunt|u|🌕|Hunter's Dream Kitchen|A hunter must grill.
Elden Ring|sites of grace, runes, messages|u|✨|Site of Grace Grill|Try bun, but hole.
Sekiro|a shinobi, a deflect, a resurrect|u|🏯|Ashina Castle Kitchen|Hesitation is defeat (at the counter).
Demon's Souls|a nexus, a world of fog|u|🌫️|Nexus Kitchen|Soul of the burger acquired.
The Witcher 3|a monster hunter for hire, contracts|u|🐺|White Orchard Tavern|Wind's howling. Burger's grilling.
Red Dead Redemption 2|an outlaw gang at the end of the Old West|d|🤠|Campfire Chuckwagon|We need burgers, Arthur.
Grand Theft Auto: San Andreas|coming home to the neighbourhood|d|🚗|Grove Street Burger Joint|Ah, here we go again (for lunch).
Grand Theft Auto V|three robbers, a sunny city|d|🌴|Sunset Boulevard Burger Stand|Mission passed: burger.
Grand Theft Auto: Vice City|neon, the '80s, pastel suits|d|🌆|Ocean Drive Burger Bar|Welcome to Vice Burger.
The Last of Us|a long road across a quiet country|d|🦒|Overgrown Diner|Endure and survive (lunch).
Uncharted 2|a treasure hunter, a train, a cliff|d|🗺️|Mountain Train Dining Car|Burger hunter.
God of War|an angry god, a boy, an axe|u|🪓|Norse Hut Kitchen|Boy! Eat.
Shadow of the Colossus|a wanderer, colossi, a quiet land|u|🗿|Forbidden Land Camp|Climb the burger.
Ico|a boy with horns, a girl, a castle|u|🏰|Castle Courtyard Kitchen|Hold hands. Hold burger.
Journey|a robed traveller and a distant mountain|d|🏜️|Desert Ruins Camp|Chirp. (Burger.)
Okami|a sun goddess as a white wolf, a brush|u|🖌️|Shrine Brush Kitchen|Draw a circle: it's a burger.
Katamari Damacy|roll everything into a ball|g|🌈|King's Kitchen|Na naaa na na na na na burger.
Kingdom Hearts|keyblades, hearts, friends|u|🗝️|Destiny Islands Shack|My friends are my burger.
Nier: Automata|androids in a quiet, overgrown world|c|🤍|Resistance Camp Canteen|Glory to burgerkind.
Shenmue|a young man, a forklift job, a quest|d|🦺|Harbour Forklift Canteen|Do you know where sailors… eat burgers?
Jet Set Radio|graffiti and rollerblades|d|🛼|Tokyo-to Garage|Jet Set Burger!
Tony Hawk's Pro Skater 2|skate parks, combos|d|🛹|Skate Park Kiosk|900 burger combo!
Guitar Hero|plastic guitars, star power|k|🎸|Garage Stage|Rock (the bun) on.
Dance Dance Revolution|arrows, a dance pad|k|⬆️|Arcade Dance Floor Kiosk|Perfect! Perfect! Burger!
Rhythm Heaven|tiny rhythm games, strange characters|g|🎵|Karate Joe's Kitchen|Burger in rhythm.
WarioWare|microgames in five seconds each|k|💥|Diamond City Studio|Microgame: EAT!
Animal Crossing|a quiet island, a raccoon landlord|g|🍃|Island Café|Yes yes! Burgers, hm?
The Sims|little people, big needs, Simlish|g|💎|Suburban Kitchen|Hunger bar: empty.
SimCity|zoning, traffic, a monster attack|k|🏙️|City Planning Office|Reticulating burgers.
Civilization|one more turn, from the stone age|k|🏛️|Ancient Capital Granary|One more burger.
StarCraft|three species, one rush|c|🛰️|Command Centre Mess|Burger in the pipe, five by five.
Age of Empires II|villagers, castles, "wololo"|k|🏰|Town Centre Kitchen|Wololo (now it's your burger).
Warcraft|"Work work", peons|k|🪓|Barracks Mess|Work work. (Grill grill.)
World of Warcraft|raids, guilds, "Leeroy"|u|🐲|Inn Hearth|LEEEROOOY… BURGERS!
Diablo II|a dungeon crawl, loot|u|🔴|Rogue Camp Kitchen|Stay a while and eat.
Baldur's Gate|a party, dice, a gate|u|🎲|Elfsong Tavern|Roll for burger.
Planescape: Torment|a man who wakes in a mortuary, no memory|k|📜|Mortuary Kitchen|What can change the nature of a burger?
Deus Ex|an augmented agent, conspiracies (non-political)|k|🕶️|Augmented Break Room|I never asked for this (burger).
System Shock 2|a ship, an AI, a voice in your ear|c|💽|Starship Medical Galley|Look at you, burger.
Thief|a master thief in the shadows|u|🕯️|Shadowed Manor Kitchen|Taffer! Where's the burger?
Dishonored|an assassin with a blink power|u|🐀|Rat-Plagued Pub|Blink to the fryer.
Hitman|a professional, a barcode, a disguise|d|🎯|Hotel Kitchen|Disguise acquired: chef.
Splinter Cell|a stealth agent, three green lights|k|🟢|Infiltration Kitchen|Lights out. Burger in.
GoldenEye 007|a spy, split-screen arguments|k|🔫|Split-Screen Bunker Café|No Oddjob. No burgers.
Counter-Strike|plant, defuse, buy menu|k|💣|Buy Zone Kiosk|Burger has been planted.
Team Fortress 2|nine classes, hats|c|🎩|Respawn Room Kitchen|Need a dispenser (of burgers) here.
Left 4 Dead|four survivors, a safe room|d|🚪|Safe Room Kitchen|Burger in the safe room.
Call of Duty 4|"Press F" (to eat)|d|🎖️|Barracks Canteen|Press F to eat.
Gears of War|chainsaw rifles, cover|u|⚙️|Outpost Canteen|Chainsaw that bun.
Titanfall 2|a pilot and a giant robot friend|c|🦾|Titan Hangar Galley|Trust me. (I'm a burger.)
Overwatch|heroes, a payload, "high noon"|d|🕛|Payload Diner|It's high noon (lunch).
League of Legends|lanes, minions, last hits|u|🗡️|Summoner's Rift Kitchen|Burger has been slain.
Dota 2|ancients, lanes, couriers|u|🌋|Courier Kitchen|The burger courier is on its way.
Fortnite|a bus, a storm, building|d|🚌|Battle Bus Snack Stop|Thank the bus driver (for burgers).
Among Us|a crew, an impostor, tasks|c|🚀|Cafeteria (Emergency Meeting)|Burger was not the impostor.
Rocket League|cars playing football|d|⚽|Arena Kiosk|What a save! (of the burger)
Gran Turismo|real cars, racing lines|d|🏎️|Pit Lane Kiosk|The real burger simulator.
OutRun|sunset coasts, palm roads|d|🌴|Sunset Coast Highway|Pick a song. Pick a road. Pick a burger.
Burnout 3|crashes, takedowns|d|💥|Crash Junction Diner|Takedown! (of a burger)
Need for Speed: Most Wanted|street racing, police chases|d|🚓|Rockport Garage|Most Wanted: burger.
F-Zero|hover racers, very fast|d|🔵|Mute City Pit|Show me your moves! (at the grill)
Star Fox 64|"Do a barrel roll!"|c|🦊|Arwing Hangar Galley|Do a burger roll!
Wipeout|anti-gravity racing, techno|d|🟪|Anti-Gravity Pit Stop|Burger zone, techno edition.
Rez|shooting to the beat in cyberspace|c|🎛️|Cyberspace Kiosk|Burger, in sync with the beat.
Tetris Effect|blocks and feelings|k|✨|Zone Café|Feel the burger.
Myst|an island of puzzles and books|k|📚|Island Library Kitchen|Link to the Burger Age.
Monkey Island|a wannabe pirate, insult sword fighting|d|🐒|Scumm Bar|Look behind you! A three-headed burger!
Grim Fandango|a travel agent for the dead|d|💀|Calavera Café|Burger of the Four Years.
Day of the Tentacle|three friends, time travel by toilet|g|🐙|Mansion Kitchen|Purple tentacle wants burgers.
Prince of Persia|a prince, sand, time rewinds|u|⏳|Palace Kitchen|That's not how it happened. (I ate it.)
Assassin's Creed II|a young noble, rooftops, a leap of faith|d|🦅|Florence Rooftop Stall|Leap of faith (into the burger cart).
Batman: Arkham Asylum|a caped detective in an asylum|k|🦇|Asylum Kitchen|Detective mode: burger located.
Spider-Man (2018)|swinging over the city|d|🕸️|Rooftop Food Truck|Your friendly neighbourhood burger.
Death Stranding|a courier reconnecting a country|d|📦|Delivery Terminal|Like! (on your burger).
Outer Wilds|a 22-minute solar system|c|🔭|Campfire Observatory|Marshmallows and burgers, every 22 minutes.
Subnautica|an ocean planet, a crash landing|c|🐠|Lifepod Galley|Water. Food. Burger.
Inside|a boy runs into a facility|d|🏭|Facility Kitchen|Keep moving. Keep eating.
Limbo|a boy in a black-and-white wood|d|🌲|Forest Clearing|A quiet, grey burger.
Braid|time rewinds, a princess|k|🧩|Puzzle Castle Kitchen|The burger is in another castle (again).
Spelunky|caves, traps, shopkeepers|u|💰|Cave Shop|Don't anger the burger shopkeeper.
Super Meat Boy|a cube of meat, very hard levels|g|🥩|Meat Factory Floor|It's just meat. Very fast meat.
Cuphead|1930s cartoons, a devil's deal|g|☕|Inkwell Diner|You made a deal (for fries).
Shovel Knight|a knight with a shovel|u|🪏|Village Kitchen|Shovel justice! Burger justice!
Mega Man 2|robot masters, weapon get|c|🔵|Dr. Light's Lab Kitchen|You got: Burger Buster!
Contra|run-and-gun, the Konami code|d|🎮|Jungle Base Kitchen|Up up down down… extra burgers.
Pitfall!|a jungle, vines, logs|d|🐊|Jungle Stand|Swing over to the burgers.
Frogger|crossing the road|d|🐸|Roadside Pond|Why did the frog cross the road? Burgers.
Galaga|a tractor beam, dual fighters|c|🛸|Arcade Galaxy Diner|Dual burger!
Asteroids|rocks, a tiny ship, inertia|c|☄️|Asteroid Belt Kiosk|Small asteroid: one burger.
Pong|two paddles, a ball|k|⬜|Arcade Pong Table|Bloop. Bloop. Burger.
Zork|a white house, a mailbox, a grue|k|📬|White House Kitchen|You are likely to be eaten by a burger.
Elite|space trading, docking|c|🪐|Coriolis Station Diner|Docking computer on (for burgers).
Lemmings|tiny walkers, one job each|g|💚|Lemming Kitchen|Oh no! (They want burgers.)
Pikmin|a tiny captain, a hundred helpers|g|🌸|Garden Crash Site|Pikmin carry the burger home.
Kirby|a pink puff who copies abilities|g|🌟|Dream Land Kitchen|Copy ability: Burger.
Splatoon|ink, squid kids, turf wars|d|🦑|Inkopolis Kiosk|Booyah! Burger!
Super Smash Bros.|everyone fights everyone|u|💥|Final Destination Kiosk|Burger. Final Destination. No items.
Fire Emblem|tactics, permadeath, support talks|u|🛡️|Camp Mess Tent|Support rank S: burger.
Advance Wars|cute tactics, tanks and towns|k|🏁|HQ Mess Tent|Burger captured!
XCOM|tactical aliens, 95% chance|k|🎯|Base Canteen|95% chance to eat. Missed.
Into the Breach|time-travelling mechs and puzzles|c|🦗|Mech Hangar Kitchen|Burger blocked.
Slay the Spire|a card deck, a tower|u|🃏|Spire Campfire|Rest or smith the burger?
Balatro|poker hands, jokers, absurd multipliers|k|🃏|Joker's Table|Flush of burgers ×6.
Vampire Survivors|survive 30 minutes, everything explodes|u|🧄|Mad Forest Kiosk|Garlic burger evolution.
Disco Elysium|a detective with no memory and many inner voices|k|🕺|Hostel Cafeteria|Your inner voices want a burger.
Return of the Obra Dinn|a ghost ship and a pocket watch|k|⚓|Ship's Galley|Deduce who ate the burger.
Her Story|old police interview clips|k|💾|Archive Terminal|Search: burger.
Untitled Goose Game|a horrible goose|g|🪿|Village Garden|Honk. (Stole the burger.)
Overcooked|chaotic co-op kitchens|g|🔥|Conveyor Chaos Kitchen|Order up! Order up!
Cooking Mama|cutting, frying, a proud mama|g|👩‍🍳|Mama's Kitchen|Better than Mama!
Diner Dash|seat them, serve them, faster|g|🍽️|Busy Diner|Combo: burger chain!
Five Nights at Freddy's|a night guard, animatronics|k|🐻|Pizzeria Security Office|Night 3. The burgers are moving.
Pulp Fiction|a Big Kahuna Burger, a glowing briefcase|d|🥤|Big Kahuna Diner|A Royale with Cheese.
Kill Bill: Vol. 1|a yellow jumpsuit, a sword, a list|d|🟨|Yellow Jumpsuit Garage|Revenge is a dish best served hot.
Reservoir Dogs|a heist, suits, colour-coded names|d|🕶️|Breakfast Diner|Mr. Burger, tip your waitress.
Once Upon a Time in Hollywood|an actor and his stunt double, 1969|d|🎬|Studio Lot Diner|A burger, Hollywood style.
Enter the Dragon|a hall of mirrors, "Don't think. Feel."|u|🐉|Hall of Mirrors Kitchen|Don't think. Eat.
The Godfather|a family business, an offer|d|🍊|Family Restaurant|An offer he can't refuse: fries.
The Dark Knight|a city's protector and an agent of chaos|d|🃏|Gotham Diner|Why so hungry?
The Lord of the Rings|a small hero, a long walk, a ring|u|💍|Shire Kitchen|One burger to rule them all.
The Matrix|red pill, blue pill|k|💊|Construct Kitchen|There is no bun.
Star Wars|a farm boy, a galaxy far away|c|✨|Cantina Kiosk|Use the fork, Luke.
The Empire Strikes Back|a swamp training, a cold planet|c|❄️|Ice Base Canteen|Do. Or do not. There is no burger.
Inception|dreams within dreams, a spinning top|k|🌀|Dream Level Kitchen|A burger within a burger within a burger.
Interstellar|a farmer, a wormhole, time dilation|c|🪐|Endurance Galley|One hour here: seven burgers on Earth.
Fight Club|the first rule|k|🧼|Basement Kitchen|The first rule of Burger Club.
Forrest Gump|a box of chocolates, running|d|🏃|Bus Stop Bench|Life is like a box of burgers.
Goodfellas|a life in the business, a long tracking shot|d|🍝|Back-Door Kitchen|As far back as I can remember, I wanted burgers.
Seven Samurai|a village hires samurai|u|🌾|Village Rice Kitchen|Seven samurai. Seven burgers.
City of God|a boy with a camera, a neighbourhood|d|📷|Neighbourhood Grill|The camera sees the burger.
The Usual Suspects|five suspects, a lineup|k|☕|Interrogation Room|The greatest trick was convincing you it's a salad.
Léon: The Professional|a quiet hitman, a plant, a girl|d|🪴|Apartment Kitchen|Milk. Plant. Burger.
Casablanca|a nightclub, letters of transit|d|🎹|Rick's Café|Of all the burger joints in all the world.
Raiders of the Lost Ark|an archaeologist, a golden idol, a boulder|u|🎩|Temple Snack Stall|It belongs in a burger.
Back to the Future|a DeLorean, 88 mph|d|⚡|Twin Pines Mall Diner|Great Scott! 1.21 gigaburgers!
Terminator 2|a cyborg protector, "I'll be back"|d|🕶️|Biker Bar Grill|I'll be back (for fries).
The Terminator|a cyborg from the future|d|🤖|Tech Noir Diner|Come with me if you want to eat.
Alien|a crew, a ship, something aboard|c|👽|Nostromo Galley|In space, no one can hear you munch.
Aliens|marines on a colony, "game over, man"|c|🔫|Colony Mess Hall|Game over, man! (Out of fries.)
Blade Runner|a detective in rain, replicants|d|🌧️|Noodle Bar in the Rain|Burgers lost in time, like tears in rain.
2001: A Space Odyssey|a monolith, a calm computer|c|⬛|Discovery One Galley|I'm sorry, Dave. I'm afraid I can't serve that.
The Shining|a winter hotel, a caretaker|k|🪓|Overlook Hotel Kitchen|All work and no burgers makes Jack…
Rear Window|a broken leg, a neighbour's window|k|🔭|Courtyard Apartment|Watching the neighbours eat burgers.
Vertigo|a detective, a fear of heights|d|🌀|Bell Tower Café|Dizzy for burgers.
North by Northwest|a mistaken identity, a crop duster|d|✈️|Prairie Bus Stop|A burger by northwest.
Jaws|a beach town, a big fish|d|🦈|Beach Shack Grill|We're gonna need a bigger bun.
Jurassic Park|a theme park with dinosaurs|d|🦖|Visitor Centre Café|Life finds a way (to the burger).
Indiana Jones and the Last Crusade|a father, a son, a cup|u|🏺|Desert Canyon Camp|Choose the burger wisely.
The Shawshank Redemption|a banker, a prison library, patience|k|🔨|Prison Library|Get busy grilling, or get busy dining.
12 Angry Men|a jury room, one doubt|k|🪑|Jury Room|Reasonable doubt about the pickles.
One Flew Over the Cuckoo's Nest|a ward, a rebel, a nurse|k|💊|Ward Day Room|The World Series of burgers.
The Good, the Bad and the Ugly|three gunmen, buried gold|d|🌵|Desert Graveyard Grill|There are two kinds of people: those with burgers, and those who dig.
Once Upon a Time in the West|a harmonica, a railroad town|d|🪗|Railroad Station Grill|A harmonica and a burger.
A Fistful of Dollars|a stranger rides into town|d|🤠|Border Town Cantina|A fistful of fries.
Unforgiven|an old gunman, one last job|d|🌧️|Prairie Saloon|Deserve's got nothing to do with burgers.
Gladiator|a general becomes a gladiator|u|🏟️|Arena Kitchen|Are you not fed?
The Prestige|two rival magicians|k|🎩|Theatre Backstage|Are you watching closely? (The burger.)
Memento|a man with short-term memory loss, notes|k|📸|Motel Room|Remember: I ordered a burger.
The Departed|two moles, two sides|d|🐀|Southie Diner|Who's the burger mole?
Heat|a cop and a thief, a diner scene|d|☕|Coffee Shop Booth|Two men, a coffee, a burger.
Die Hard|a tower, a vest, a holiday party|k|🎄|Nakatomi Break Room|Yippee-ki-yay, burger.
The Big Lebowski|a dude, a rug, bowling|g|🎳|Bowling Alley Snack Bar|The Dude abides (burgers).
Fargo|a snowy town, a pregnant police chief|d|❄️|Snowy Diner|Oh ya, you betcha (a burger).
No Country for Old Men|a coin toss, a case of money|d|🪙|Gas Station Counter|Call it. (Burger or fries.)
There Will Be Blood|an oilman|d|🛢️|Oil Derrick Shack|I drink your milkshake!
Taxi Driver|a night driver, a mirror|d|🚕|Late-Night Taxi Diner|You talkin' to me? (Order 47.)
Rocky|a boxer, raw eggs, a staircase|u|🥚|Philly Gym Grill|Yo, Adrian! Burgers!
Raging Bull|a boxer, black and white|u|🥊|Bronx Gym Grill|I coulda been a burger.
Toy Story|toys come alive when no one is looking|g|🤠|Bedroom Kitchen|To infinity and the burger!
WALL-E|a little robot cleaning an empty Earth|g|🤖|Trash Compactor Kitchen|Burger-E.
Up|a house, balloons, a grumpy widower|c|🎈|Floating House Kitchen|Adventure is out there (and it's lunch).
Finding Nemo|a clownfish father crosses the ocean|c|🐠|Reef Kitchen|Just keep grilling.
Monsters, Inc.|a factory that runs on screams|k|👁️|Scream Floor Canteen|We scare because we care (about lunch).
Ratatouille|a rat who wants to cook|g|🐀|Paris Kitchen|Anyone can cook. Anyone can grill.
Inside Out|five feelings in a control room|k|🧠|Headquarters Kitchen|Joy: burger. Sadness: no burger.
Coco|a boy, a guitar, a colourful afterlife|d|🎸|Marigold Bridge Kiosk|Remember me (and my burger).
The Lion King|a cub, a pride, a song|u|🦁|Pride Rock Grill|Hakuna ma-burger.
Beauty and the Beast|a cursed castle, talking cutlery|g|🌹|Enchanted Castle Kitchen|Be our guest (have a burger).
Shrek|an ogre, a swamp, a donkey|g|🧅|Swamp Kitchen|Burgers are like onions. They have layers.
How to Train Your Dragon|a Viking boy befriends a dragon|c|🐉|Berk Great Hall|How to grill your burger.
Spider-Man: Into the Spider-Verse|many spider-people, one leap|d|🕷️|Brooklyn Rooftop Truck|Anyone can wear the bun.
Mad Max: Fury Road|a desert chase, a war rig|d|🔥|War Rig Kitchen|Witness me (eating this burger)!
Gravity|an astronaut adrift|c|🛰️|Space Station Galley|Let go of the burger. No, don't.
Groundhog Day|the same day, again|g|🦫|Punxsutawney Diner|It's burger day. Again.
The Truman Show|a man whose life is a TV show|k|🎥|Seahaven Diner|Good morning, and in case I don't see you, burger.
Eternal Sunshine of the Spotless Mind|erasing memories of a relationship|k|🌞|Memory Clinic Café|Erase everything but the burger.
Her|a man falls for his operating system|k|💬|Apartment Kitchen|My OS ordered a burger.
Edge of Tomorrow|live, die, repeat|d|🔁|Base Canteen|Live. Eat. Repeat.
Everything Everywhere All at Once|a laundromat, the multiverse|k|🥯|Laundromat Back Room|Everything burger, everywhere, all at once.
Parasite|two families, one house|k|🍑|Basement Kitchen|Ram-don burger.
Oldboy|a man locked away for years, dumplings|k|🥟|Locked Room|Fifteen years of dumplings. Then a burger.
Memories of Murder|detectives in a rural town|k|🌾|Countryside Station|Did you eat a burger today?
The Host|a monster in a river|d|🐟|Riverside Snack Kiosk|The river wants burgers.
Train to Busan|a train, a long way to go|d|🚆|Dining Car|Next stop: burger.
Rashomon|four versions of one story|k|🌧️|Ruined Gate Shelter|Everyone tells the burger differently.
Yojimbo|a ronin plays two gangs|u|🍶|Wind-Swept Town Inn|A bodyguard for burgers.
Ran|an old lord divides his kingdom|u|🏯|Castle Kitchen|Three arrows. Three burgers.
Ikiru|a clerk finds a last purpose|k|🛝|City Office|Life is short. Eat a burger.
Pan's Labyrinth|a girl, a faun, three tasks|u|🗝️|Labyrinth Garden|Three tasks. Then a burger.
Amélie|a shy waitress in Montmartre|g|🍮|Montmartre Café|Cracking the crème brûlée (and the bun).
Cinema Paradiso|a projectionist and a boy|k|🎞️|Village Cinema Booth|The last burger reel.
The Intouchables|an unlikely friendship|d|🚙|Paris Drive|Burgers, top down.
Lock, Stock and Two Smoking Barrels|a card game gone wrong|d|🔫|East End Pub|It's been emotional. (Burger.)
Snatch|a stolen diamond, a boxer|d|💎|Bare-Knuckle Pub|Do you know what "nemesis" means? A burger.
Monty Python and the Holy Grail|coconuts, a grail, a killer rabbit|u|🥥|Castle Anthrax Kitchen|'Tis but a burger!
The Princess Bride|a farm boy, true love, a sword fight|u|⚔️|Fire Swamp Grill|Hello. My name is Burger. Prepare to eat.
The Wizard of Oz|a yellow brick road|d|🌪️|Emerald City Kiosk|There's no place like a burger.
Stand by Me|four boys on a long walk|d|🛤️|Railroad Track Camp|I never had any burgers like the ones I had when I was twelve.
Good Will Hunting|a janitor genius|k|🧮|University Hallway|How do you like them burgers?
Donnie Darko|a giant rabbit, a jet engine|k|🐰|Suburban Kitchen|28 days, 6 hours, 42 minutes, 12 seconds… to lunch.
12 Monkeys|a time traveller, a virus (offscreen)|k|🐒|Asylum Day Room|The army of the twelve burgers.
The Thing|an Antarctic station, paranoia|c|🧊|Antarctic Station Kitchen|Is that the real burger?
The Sixth Sense|a boy who sees what others don't|k|👻|Child's Bedroom|I see burgers.
Shutter Island|two marshals, an island hospital|k|🏝️|Island Ward Kitchen|Live as a burger, or die as a salad?
Black Swan|a ballerina, perfection|k|🦢|Rehearsal Room|I was perfect. (The burger was too.)
Whiplash|a drummer, a tempo|k|🥁|Practice Room|Not quite my tempo (burger).
La La Land|a jazz pianist and an actress|d|🎹|Observatory Hill Kiosk|Here's to the ones who grill.
The Grand Budapest Hotel|a concierge and a lobby boy|g|🏨|Pastry Kitchen|Mendl's burgers.
Squid Game|childhood games, a big prize|k|🦑|Dormitory Cafeteria|Red light, green burger.
Twin Peaks|a town, cherry pie, damn fine coffee|d|🦉|Double R Diner|Damn fine coffee. And a burger.
Stranger Things|a small town, a strange other side|d|🚲|Arcade Snack Bar|Friends don't lie (about burgers).
The X-Files|two agents, unexplained cases|k|🛸|Basement Office|The burger is out there.
Doctor Who|a time traveller in a police box|c|🟦|TARDIS Kitchen|Bigger on the inside (the burger).
Lost|a plane crash, an island, numbers|d|🔢|Beach Camp Kitchen|4 8 15 16 23 42 burgers.
`;

export interface RefTheme {
  work: string;
  note: string;
  base: 'grill' | 'drive' | 'desk' | 'dungeon' | 'cockpit';
  motif: string;
  place: string;
  tagline: string;
}

const BASES = { g: 'grill', d: 'drive', k: 'desk', u: 'dungeon', c: 'cockpit' } as const;

export const REFS: readonly RefTheme[] = RAW.trim()
  .split('\n')
  .map((line) => {
    const [work, note, b, motif, place, tagline] = line.split('|');
    return {
      work: work!,
      note: note!,
      base: BASES[b as keyof typeof BASES],
      motif: motif!,
      place: place!,
      tagline: tagline!,
    };
  });
