// The rules of Beaver's Looting: what a dead creature gives. Used by the generator (tools/generate.ts, writes the
// items of the compendiums) and at runtime (src/main.ts, decides what a body gives).
// Our own numbers, items and words; nothing is copied from a book.
// Plain TypeScript (types only, no enums): Node runs it directly for the tools.
//
// A creature is matched by its name (actor or token, case-insensitive, whole words), its type (dnd5e
// system.details.type.value), its size and its challenge rating.

/** the harvests; "loot" is searching the body */
export type HarvestKind = "butcher" | "skin" | "trophy" | "venom" | "essence";
export type Kind = HarvestKind | "loot";

/** the key of a kind's mark on a body (Beaver's Crafting's body in Cost, 2.6.0): the once.id of the recipe's body line */
export const bodyKey = (kind: Kind): string => `beavers-looting-${kind}`;

export interface Harvest {
  name: string;
  img: string;
  /** what the DC depends on */
  check: "size" | "cr" | "venom";
  /** dnd5e skill abbreviations */
  skills: string[];
  /** the Poisoner's Kit is an alternative */
  tool?: boolean;
}

/** a challenge rating band: gem and curio chances, DC (the coins grow by the challenge rating: worthOf) */
export interface Band {
  min: number;
  max: number;
  dc: number;
  gem: { chance: number; table: number };
  curio: number;
}

/** which creatures fit: any of the names (whole words) or types, none of "not", of CR minCr or more */
export interface Match {
  names?: string[];
  types?: string[];
  not?: string[];
  /** 2.4.0: the least challenge rating (a lord's trophy: not from a minotaur named after it) */
  minCr?: number;
}

export interface Material {
  name: string;
  /** below icons/, or a full path */
  img: string;
  /** gp */
  value: number;
  kind: HarvestKind;
  /** of all materials of a slot only the first that fits is given */
  slot?: string;
  /** number, "size" (meat), "cr" (1 + CR/5) or "dragon" (by age) */
  qty?: number | "size" | "cr" | "dragon";
  /** 0..1, or "heartstone" (by the dragon's age) */
  chance?: number | "heartstone";
  match: Match;
  use: string;
  // trophies of one monster
  cr?: number;
  legendary?: boolean;
  trophy?: boolean;
}

/** [name, icon, kind, monsters (names), CR, legendary, use, more of the match (not, minCr)] */
export type TrophyRow = [string, string, HarvestKind, string[], number, boolean, string, Omit<Match, "names" | "types">?];

export interface DragonAge {
  word: string;
  scales: { chance: number; formula: string } | null;
  heartstone: number;
}

/** what the rules know of a body: lower case names ("|" separated), type, size, challenge rating, treasure */
export interface Info {
  names: string;
  type: string;
  size: string;
  cr: number;
  treasure: string[];
  /** Intelligence score (unknown: not used) */
  int?: number;
  /** speaks at least one language */
  speaks?: boolean;
}

/** the harvesting recipes, each can be done once per body; skill: abbreviations of dnd5e */
export const HARVESTS: Record<HarvestKind, Harvest> = {
  butcher: { name: "Butcher", img: "icons/tools/hand/cleaver.webp", check: "size", skills: ["sur"] },
  skin: { name: "Skin", img: "icons/tools/hand/knife-paring.webp", check: "size", skills: ["sur"] },
  trophy: { name: "Take Trophies", img: "icons/commodities/bones/skull-hollow-white.webp", check: "cr", skills: ["sur", "med"] },
  venom: { name: "Extract Venom", img: "icons/tools/laboratory/injector-needle-steel-green.webp", check: "venom", skills: ["nat"], tool: true },
  essence: { name: "Draw Essence", img: "icons/tools/laboratory/alembic-glass-ball-blue.webp", check: "cr", skills: ["arc", "rel", "nat"] },
};

/** looting: "Search the Body" */
export const LOOT = { name: "Search the Body", img: "icons/containers/bags/pouch-simple-leather-tan.webp" };

/** challenge rating bands for gems, curios and the DCs */
export const BANDS: Band[] = [
  { min: 0, max: 4, dc: 10, gem: { chance: 0.15, table: 10 }, curio: 0.3 },
  { min: 5, max: 10, dc: 13, gem: { chance: 0.25, table: 50 }, curio: 0.3 },
  { min: 11, max: 16, dc: 16, gem: { chance: 0.35, table: 100 }, curio: 0.2 },
  { min: 17, max: Infinity, dc: 19, gem: { chance: 0.5, table: 500 }, curio: 0.1 },
];
export const bandOf = (cr: number): Band => BANDS.find((b) => (Number(cr) || 0) <= b.max) ?? BANDS[BANDS.length - 1];
/* ---------------------------------------------------------------- */
/*  Coins                                                            */
/* ---------------------------------------------------------------- */

/**
 * what a creature is worth on average, in gp, by its challenge rating: through the averages of the DMG 2024
 * (Random Individual Treasure: 3d6 gp, 2d8×10 gp, 2d10×10 pp, 2d8×100 pp) at the middle of their ranges, growing
 * evenly from one challenge rating to the next; above them ×1.25 per challenge rating, up to 30
 */
export const WORTH_ANCHORS: [number, number][] = [[0, 4.8], [2, 10.5], [7.5, 90], [13.5, 1100], [20.5, 9000]];
export const WORTH_GROWTH = 1.25;
export const MAX_CR = 30;
export function worthOf(cr: number): number {
  const c = Math.min(MAX_CR, Math.max(0, Number(cr) || 0));
  const [lastCr, lastGp] = WORTH_ANCHORS[WORTH_ANCHORS.length - 1];
  if (c >= lastCr) return lastGp * Math.pow(WORTH_GROWTH, c - lastCr);
  const i = WORTH_ANCHORS.findIndex(([x]) => x >= c);
  if (i <= 0) return WORTH_ANCHORS[0][1];
  const [x0, y0] = WORTH_ANCHORS[i - 1], [x1, y1] = WORTH_ANCHORS[i];
  return y0 * Math.pow(y1 / y0, (c - x0) / (x1 - x0));
}

/** the luck of a body: 1d6 × 1d6 / 12.25 (0.08 … 2.9, 1 on average): empty pockets to a fat purse */
export function luck(random: () => number = Math.random): number {
  const d6 = () => 1 + Math.floor(random() * 6);
  return (d6() * d6()) / 12.25;
}

/** the coins, worth in gp each */
export const COINS: [string, number][] = [["pp", 10], ["gp", 1], ["sp", 0.1], ["cp", 0.01]];

/**
 * a purse worth gp, in mixed coins: most in the largest coin that fits (pp from 200 gp, gp from 2, sp from 0.2), the
 * next coin (up to about 200 of them), some small change (up to about 40) in the one after
 */
export function purseOf(gp: number, random: () => number = Math.random): Record<string, number> {
  const top = gp >= 200 ? 0 : gp >= 2 ? 1 : gp >= 0.2 ? 2 : 3;
  const purse: Record<string, number> = {};
  const put = (i: number, n: number) => { if (n > 0) purse[COINS[i][0]] = (purse[COINS[i][0]] ?? 0) + n; };
  const [, v0] = COINS[top];
  let rest = Math.max(0, gp);
  const first = top === 3 ? Math.round(rest / v0) : Math.floor((rest * (0.6 + random() * 0.35)) / v0);
  put(top, first);
  rest -= first * v0;
  if (top === 3) return purse;
  const [, v1] = COINS[top + 1];
  if (top === 2) { put(3, Math.round(rest / v1)); return purse; }
  const [, v2] = COINS[top + 2];
  const change = Math.min(rest, (1 + Math.floor(random() * 30)) * v2);
  // the next coin: up to about 200 of them, what is more goes back into the largest coin
  const second = Math.min(Math.floor((rest - change) / v1 + 1e-9), 20 + Math.floor(random() * 181));
  put(top + 1, second);
  rest -= second * v1;
  const more = Math.floor((rest - change) / v0 + 1e-9);
  put(top, more);
  rest -= more * v0;
  const fill = Math.floor((rest - change) / v1 + 1e-9);
  put(top + 1, fill);
  rest -= fill * v1;
  put(top + 2, Math.round(rest / v2 + 1e-9));
  return purse;
}

/** a purse in gp */
export const gpOf = (purse: Record<string, number>): number =>
  Object.entries(purse ?? {}).reduce((s, [c, n]) => s + (COINS.find(([k]) => k === c)?.[1] ?? 1) * (Number(n) || 0), 0);

/** DC of the checks that depend on the size (butcher, skin) */
export const SIZE_DC: Record<string, number> = { tiny: 8, sm: 10, med: 10, lg: 12, huge: 14, grg: 16 };
/** how many portions of meat, by size */
export const SIZE_QTY: Record<string, number> = { tiny: 1, sm: 1, med: 2, lg: 4, huge: 8, grg: 16 };

/** who can be searched: humanoids and creatures with a treasure of the Monster Manual 2024 (dnd5e: individual, arcana,
 * armaments, implements, relics); "any" (mostly a hoard in the lair) only for thinking creatures */
export const LOOT_TYPES = ["humanoid"];
export const LOOT_TREASURE = ["individual", "arcana", "armaments", "implements", "relics"];
/** and thinking creatures: this Intelligence or more, or speaking a language */
export const LOOT_MIN_INT = 8;
/** and these by name: folk of other types, and creatures that walk among people */
export const LOOT_NAMES = ["gnoll", "goblin", "hobgoblin", "bugbear", "orc", "duergar", "drow", "vampire", "werewolf",
  "wererat", "wereboar", "weretiger", "werebear"];
/** folk whose type is never searched otherwise (kobolds are dragons in the 2024 rules) */
export const LOOT_FOLK = ["kobold", "merfolk", "azer"];
/** never searched for coins (humanoids are): animals, also when they talk or are clever (a giant eagle, a pegasus, a worg,
 * a pseudodragon); creatures without a body to search (ghosts, wraiths, a will-o'-wisp) and swarms */
export const NO_LOOT_NAMES = ["eagle", "owl", "elk", "vulture", "hawk", "wolf", "dog", "hound", "horse", "pegasus", "unicorn",
  "nightmare", "worg", "pseudodragon",
  "ghost", "specter", "spectre", "poltergeist", "wraith", "banshee", "allip", "will-o'-wisp", "swarm"];
/** never searched for coins, whatever their treasure (dragons are: they think, many take the shape of people) */
export const NO_LOOT_TYPES = ["beast", "plant", "construct", "ooze", "elemental"];

/* ---------------------------------------------------------------- */
/*  Loot: gems and curios (pack "Loot")                               */
/* ---------------------------------------------------------------- */

/** value in gp → [name, icon] */
export const GEMS: Record<number, [string, string][]> = {
  10: [
    ["Agate", "icons/commodities/gems/gem-rough-oval-orange.webp"],
    ["Hematite", "icons/commodities/gems/gem-rough-cushion-red-white.webp"],
    ["Malachite", "icons/commodities/gems/gem-rough-drop-green.webp"],
    ["Rose Quartz", "icons/commodities/gems/gem-rough-heart-pink.webp"],
  ],
  50: [
    ["Bloodstone", "icons/commodities/gems/gem-rough-square-red.webp"],
    ["Carnelian", "icons/commodities/gems/gem-rough-pear-orange.webp"],
    ["Moonstone", "icons/commodities/gems/gem-rough-oval-white.webp"],
    ["Onyx", "icons/commodities/gems/gem-faceted-cushion-teal-black.webp"],
  ],
  100: [
    ["Amber", "icons/commodities/gems/gem-amber-insect-orange.webp"],
    ["Amethyst", "icons/commodities/gems/gem-cut-faceted-princess-purple.webp"],
    ["Garnet", "icons/commodities/gems/gem-faceted-navette-red.webp"],
    ["Jade", "icons/commodities/gems/gem-cut-table-green.webp"],
  ],
  500: [
    ["Aquamarine", "icons/commodities/gems/gem-faceted-oval-blue.webp"],
    ["Black Pearl", "icons/commodities/gems/pearl-purple-dark.webp"],
    ["Topaz", "icons/commodities/gems/gem-faceted-octagon-yellow.webp"],
    ["Spinel", "icons/commodities/gems/gem-faceted-teardrop-pink.webp"],
  ],
  1000: [
    ["Emerald", "icons/commodities/gems/gem-faceted-large-green.webp"],
    ["Ruby", "icons/commodities/gems/gem-faceted-radiant-red.webp"],
    ["Sapphire", "icons/commodities/gems/gem-faceted-asscher-blue.webp"],
    ["Star Opal", "icons/commodities/gems/pearl-swirl-teal.webp"],
  ],
};

/** names of the roll tables (pack "Loot Tables"): looked up by name, never translated */
export const TABLE_NAMES = { gems: (value: number | string) => `Gems (${value} gp)`, curios: "Curios" };

/** small things people carry: [name, img, value gp, description] */
export const CURIOS: [string, string, number, string][] = [
  ["Gold Tooth", "icons/commodities/bones/tooth-molar-yellow.webp", 5, "Pulled, not given."],
  ["Silver Ring", "icons/equipment/finger/ring-band-engraved-silver.webp", 10, "A plain band with a worn inscription."],
  ["Copper Locket", "icons/equipment/neck/pendant-bronze-gem-blue.webp", 5, "It holds a faded portrait of someone."],
  ["Bone Dice", "icons/sundries/gaming/dice-pair-white-green.webp", 1, "Carved from a knuckle. They roll a six more often than they should."],
  ["Silk Kerchief", "icons/commodities/cloth/cloth-patterned-pink.webp", 2, "Embroidered with initials that are not the owner's."],
  ["Ivory Comb", "icons/commodities/bones/bone-jaw-teeth-white.webp", 15, "Finely carved, missing two teeth."],
  ["Signet Seal", "icons/commodities/treasure/token-gold-cross.webp", 25, "The crest of a house that may still look for it."],
  ["Lucky Charm", "icons/commodities/treasure/trinket-totem-bone-green.webp", 1, "It did not help its last owner."],
  ["Brass Spyhole", "icons/commodities/treasure/lense-pipe-bronze.webp", 10, "A small tube with a lens; it shows things a bit closer."],
  ["Love Letter", "icons/sundries/documents/envelope-sealed-red-tan.webp", 0, "Sealed. Someone is still waiting for an answer."],
];

/* ---------------------------------------------------------------- */
/*  Harvest materials (pack "Harvest Materials")                      */
/* ---------------------------------------------------------------- */
// kind: the harvest that gives it. slot: of all items of a slot only the first that fits is given (one meat, one
// hide). match: names (whole words) or types (any of them fits); not: names that never fit. qty: number, "size" (meat),
// "cr" (1 + CR/5) or "dragon" (by age, see DRAGON_AGE). chance: 0..1 (default 1).
// value in gp. For trophies of one monster the value follows its CR and whether it is legendary (see trophyValue).

const DRAGON_COLORS = ["black", "blue", "green", "red", "white", "brass", "bronze", "copper", "gold", "silver"];
const DINOSAURS = ["allosaurus", "ankylosaurus", "triceratops", "tyrannosaurus", "plesiosaurus", "pteranodon", "brontosaurus",
  "deinonychus", "dimetrodon", "hadrosaurus", "quetzalcoatlus", "stegosaurus", "velociraptor"];
const BIRDS = ["hawk", "eagle", "owl", "vulture", "raven", "axe beak", "blood hawk", "griffon", "hippogriff", "roc", "harpy",
  "giant strider"];
const BUGS = ["spider", "scorpion", "centipede", "wasp", "fly", "insect", "beetle", "swarm", "grub", "tick", "crawler",
  "kruthik", "ankheg"];
const INCORPOREAL = ["ghost", "specter", "wraith", "shadow", "will-o'-wisp", "allip", "banshee", "poltergeist",
  "vampiric mist", "eidolon"];

export const MATERIALS: Material[] = [
  // ---- butcher: meat, one per body
  { name: "Dragon Meat", img: "consumables/meat/steak-glowing-fatty-white", value: 10, kind: "butcher", slot: "meat", qty: "size",
    match: { types: ["dragon"], not: ["kobold"] }, use: "A feast that warms for days." },
  { name: "Dinosaur Steak", img: "consumables/meat/steak-marbled", value: 1, kind: "butcher", slot: "meat", qty: "size",
    match: { names: DINOSAURS }, use: "Feeds a whole camp." },
  { name: "Fish Fillet", img: "consumables/meat/fillet-fish-pink-white", value: 0.1, kind: "butcher", slot: "meat", qty: "size",
    match: { names: ["shark", "piranha", "quipper", "killer whale", "seahorse", "sea horse", "dolphin", "fish"] }, use: "Rations." },
  { name: "Crab Meat", img: "consumables/meat/claw-crab-lobster-red", value: 0.2, kind: "butcher", slot: "meat", qty: "size",
    match: { names: ["crab"] }, use: "A delicacy at the coast." },
  { name: "Tentacle", img: "consumables/meat/octopus-tentacle-cut-purple", value: 0.2, kind: "butcher", slot: "meat", qty: "size",
    match: { names: ["octopus", "squid"] }, use: "Chewy, but filling." },
  { name: "Frog Legs", img: "consumables/meat/frog-leg-raw-green", value: 0.1, kind: "butcher", slot: "meat", qty: "size",
    match: { names: ["frog", "toad"] }, use: "Swamp cuisine." },
  { name: "Fowl", img: "consumables/meat/chicken-breast-raw-pink", value: 0.1, kind: "butcher", slot: "meat", qty: "size",
    match: { names: BIRDS, not: ["harpy"] }, use: "Rations." },
  { name: "Reptile Meat", img: "consumables/meat/hock-leg-skin-brown", value: 0.1, kind: "butcher", slot: "meat", qty: "size",
    match: { names: ["lizard", "crocodile", "snake", "turtle", "archelon"] }, use: "Rations." },
  { name: "Rotten Flesh", img: "consumables/meat/steak-spoiled-yellow", value: 0, kind: "butcher", slot: "meat", qty: "size",
    match: { names: ["zombie", "ghoul", "ghast", "spawn of kyuss", "witherling"] }, use: "Bait for things you don't want to meet." },
  { name: "Monster Meat", img: "consumables/meat/steak-alien-orange", value: 1, kind: "butcher", slot: "meat", qty: "size",
    match: { types: ["monstrosity"], not: ["rust monster", "mimic", "yuan-ti", "medusa", "harpy", "doppelganger", "drider", "werewolf", "wererat", "wereboar", "weretiger", "werebear", ...BUGS] },
    use: "Strange stews; best not to ask." },
  { name: "Game Meat", img: "consumables/meat/hock-leg-red-brown", value: 0.2, kind: "butcher", slot: "meat", qty: "size",
    match: { types: ["beast"], not: [...BUGS, "rat", "bat"] }, use: "Rations, stews, bait." },

  // ---- skin: one hide per body (dragons: scales by age)
  { name: "Winter Pelt", img: "commodities/leather/fur-white", value: 10, kind: "skin", slot: "hide",
    match: { names: ["polar bear", "winter wolf", "mammoth", "yeti"] }, use: "Cold-weather gear." },
  { name: "Bear Pelt", img: "commodities/leather/fur-pelt-bear", value: 5, kind: "skin", slot: "hide",
    match: { names: ["bear", "owlbear"] }, use: "Cloaks and rugs." },
  { name: "Spotted Pelt", img: "commodities/leather/fur-pelt-spotted-tan", value: 8, kind: "skin", slot: "hide",
    match: { names: ["lion", "tiger", "panther", "leopard", "girallon"] }, use: "Garments for nobles." },
  { name: "Wolf Pelt", img: "commodities/leather/fur-brown", value: 2, kind: "skin", slot: "hide",
    match: { names: ["wolf", "worg", "hyena", "mastiff", "death dog", "jackal", "yeth hound", "barghest"] }, use: "Cloaks, leatherwork." },
  { name: "Thick Hide", img: "commodities/leather/leather-pelt-cured", value: 3, kind: "skin", slot: "hide",
    match: { names: ["elephant", "rhinoceros", "hippopotamus", "boar", "aurochs", "catoblepas", "ankylosaurus", "stegosaurus", "brontosaurus", "triceratops"] },
    use: "Hide armor." },
  { name: "Shark Skin", img: "commodities/leather/scales-blue", value: 2, kind: "skin", slot: "hide",
    match: { names: ["shark"] }, use: "Grips and rasps." },
  { name: "Chitin Plate", img: "commodities/leather/scale-chitin-grey", value: 4, kind: "skin", slot: "hide",
    match: { names: ["beetle", "scorpion", "centipede", "ankheg", "crab", "chuul", "kruthik", "carrion crawler", "tlincalli"] },
    use: "Light armor and shields." },
  { name: "Scaly Hide", img: "commodities/leather/scales-brown", value: 3, kind: "skin", slot: "hide",
    match: { names: ["crocodile", "lizard", "snake", "basilisk", "behir", "hydra", "wyvern", "guard drake", ...DINOSAURS] },
    use: "Scale armor and boots." },
  { name: "Feathers", img: "commodities/materials/feathers-brown", value: 0.1, kind: "skin", slot: "hide",
    match: { names: BIRDS }, use: "Fletching and quills." },
  { name: "Bat Wing", img: "commodities/biological/wing-bat-pink", value: 0.2, kind: "skin", slot: "hide",
    match: { names: ["bat"] }, use: "Potions and spell components." },
  { name: "Insect Wing", img: "commodities/biological/wing-insect-green", value: 0.2, kind: "skin", slot: "hide",
    match: { names: ["wasp", "fly", "giant insect"] }, use: "Potions." },
  { name: "Leather Hide", img: "commodities/leather/leather-scrap-brown", value: 1, kind: "skin", slot: "hide",
    match: { names: ["deer", "elk", "goat", "horse", "pony", "mule", "camel", "cow", "cattle", "ape", "baboon"], not: ["sea horse"] }, use: "Leatherwork." },
  { name: "Small Pelt", img: "commodities/leather/fur-pelt-brown", value: 0.5, kind: "skin", slot: "hide",
    match: { names: ["badger", "weasel", "cat", "rat", "otter", "fox"] }, use: "Leatherwork." },
  ...[
    ["Black", "commodities/metal/mail-scale-steel", "acid"],
    ["Blue", "commodities/leather/scales-blue-white", "lightning"],
    ["Green", "commodities/leather/scales-green", "poison"],
    ["Red", "commodities/metal/plate-steel-pink", "fire"],
    ["White", "commodities/leather/scales-white", "cold"],
    ["Brass", "commodities/metal/plate-curved-brass", "fire"],
    ["Bronze", "commodities/metal/plating-metal-tan", "lightning"],
    ["Copper", "commodities/metal/plating-metal-copper", "acid"],
    ["Gold", "commodities/metal/plate-round-steel-gold", "fire"],
    ["Silver", "commodities/metal/plate-steel", "cold"],
  ].map(([color, img, damage]): Material => ({
    name: `Dragon Scale (${color})`, img, value: 100, kind: "skin", slot: "scale", qty: "dragon",
    match: { names: [`${color.toLowerCase()} dragon`] },
    use: `Armor that resists ${damage}. Wyrmlings have none to spare; the older the dragon, the more scales.`,
  })),

  // ---- trophies: bones, teeth, horns …
  { name: "Bones", img: "commodities/bones/bone-simple-white", value: 0.1, kind: "trophy",
    match: { types: ["beast", "monstrosity", "dragon", "giant"], not: [...BUGS, "swarm"] }, use: "Glue, tools, necromancy." },
  { name: "Fangs", img: "commodities/bones/tooth-canine-white", value: 0.5, kind: "trophy",
    match: { names: ["wolf", "worg", "bear", "lion", "tiger", "panther", "hyena", "mastiff", "death dog", "snake", "crocodile", "saber"] },
    use: "Necklaces and arrowheads." },
  { name: "Shark Tooth", img: "commodities/bones/tooth-shark-brown-white", value: 1, kind: "trophy",
    match: { names: ["shark"] }, use: "Weapons and charms." },
  { name: "Claws", img: "commodities/claws/claws-plain-brown", value: 0.5, kind: "trophy",
    match: { names: ["bear", "lion", "tiger", "panther", "girallon", "leucrotta", "dire wolf", "saber"] }, use: "Charms and tools." },
  { name: "Talons", img: "commodities/claws/talon-brown", value: 0.5, kind: "trophy",
    match: { names: ["hawk", "eagle", "owl", "vulture", "blood hawk", "hippogriff", "quetzalcoatlus"] }, use: "Charms." },
  { name: "Pincer", img: "commodities/claws/claw-pincer-red", value: 1, kind: "trophy",
    match: { names: ["crab", "scorpion", "chuul", "tlincalli"] }, use: "Tools." },
  { name: "Horn", img: "commodities/bones/horn-curved-brown", value: 2, kind: "trophy",
    match: { names: ["goat", "minotaur", "gorgon", "aurochs", "triceratops", "ram"] }, use: "Drinking horns and bows." },
  { name: "Antlers", img: "commodities/bones/horn-antler-brown", value: 2, kind: "trophy",
    match: { names: ["deer", "elk"] }, use: "Tool handles and druid foci." },
  { name: "Ivory Tusk", img: "commodities/bones/horn-simple-white", value: 25, kind: "trophy",
    match: { names: ["elephant", "mammoth", "boar"] }, use: "Carvings and art." },
  { name: "Hooves", img: "commodities/bones/hooves-cloven-brown", value: 0.1, kind: "trophy",
    match: { names: ["horse", "pony", "mule", "goat", "deer", "elk", "cow", "cattle", "aurochs", "camel", "warhorse"], not: ["sea horse"] }, use: "Glue." },
  { name: "Beak", img: "commodities/bones/beak-grey-brown", value: 0.2, kind: "trophy",
    match: { names: ["hawk", "eagle", "owl", "vulture", "raven", "axe beak", "blood hawk", "hippogriff"] }, use: "Charms." },
  { name: "Turtle Shell", img: "commodities/biological/shell-turtle-grey", value: 5, kind: "trophy",
    match: { names: ["archelon", "turtle"] }, use: "Shields." },
  { name: "Fiend Horn", img: "commodities/bones/horn-curved-black", value: 15, kind: "trophy",
    match: { names: ["horned devil", "barbed devil", "bone devil", "ice devil", "glabrezu", "barghest", "tanarukk", "draegloth", "abishai"] },
    use: "Warlock foci." },
  { name: "Giant's Toenail", img: "commodities/bones/horn-worn-beige", value: 2, kind: "trophy",
    match: { types: ["giant"] }, use: "The size of a buckler, and almost as hard." },
  { name: "Dragon Tooth", img: "commodities/bones/tooth-spiked-brown", value: 75, kind: "trophy",
    match: { names: ["dragon"] }, use: "Dragontooth daggers." },
  { name: "Dragon Heartstone", img: "commodities/gems/gem-rough-heart-teal", value: 2500, kind: "trophy", chance: "heartstone",
    match: { names: ["adult", "ancient"].flatMap((age) => DRAGON_COLORS.map((c) => `${age} ${c} dragon`)) }, use: "Grows in the heart of old dragons. Legendary crafting." },

  // ---- venom: one dose
  { name: "Snake Venom", img: "consumables/potions/bottle-conical-corked-labeled-skull-poison-green", value: 25, kind: "venom",
    match: { names: ["venomous snake", "poisonous snake", "flying snake", "yuan-ti", "guardian naga", "spirit naga"] }, use: "Poisons and antitoxins." },
  { name: "Spider Venom", img: "consumables/potions/bottle-round-corked-green", value: 25, kind: "venom",
    match: { names: ["giant spider", "giant wolf spider", "neogi", "choldrith", "ettercap", "drider"] }, use: "Poisons." },
  { name: "Stinger", img: "commodities/biological/stinger-insect-brown", value: 10, kind: "venom",
    match: { names: ["scorpion", "wasp", "centipede", "tlincalli", "giant insect"] }, use: "Poisons and darts." },
  { name: "Spider Silk", img: "commodities/materials/material-webbing", value: 5, kind: "venom",
    match: { names: ["giant spider", "ettercap", "chitine", "choldrith", "drider"] }, use: "Rope and bandages." },
  { name: "Ink Sac", img: "consumables/potions/bottle-round-label-cork-purple", value: 2, kind: "venom",
    match: { names: ["octopus", "squid"] }, use: "Ink for scrolls." },
  { name: "Acid Gland", img: "commodities/biological/organ-stomach", value: 15, kind: "venom",
    match: { names: ["ankheg", "black pudding", "ochre jelly", "black dragon", "copper dragon"] }, use: "Acid flasks." },

  // ---- essence: what is left of magic
  { name: "Dragon Blood", img: "consumables/potions/bottle-round-corked-red", value: 100, kind: "essence", qty: "cr",
    match: { types: ["dragon"], not: ["kobold"] }, use: "Strength draughts and draconic rites." },
  { name: "Aberrant Ichor", img: "commodities/materials/liquid-purple", value: 10, kind: "essence", qty: "cr",
    match: { types: ["aberration"] }, use: "Draughts of the mind, and madness." },
  { name: "Aberrant Eye", img: "commodities/biological/eye-tentacle-green-orange", value: 15, kind: "essence",
    match: { names: ["gazer", "gauth", "death kiss", "spectator", "mindwitness", "eye"] }, use: "Divination." },
  { name: "Ooze Gel", img: "commodities/materials/slime-green", value: 5, kind: "essence", qty: "cr",
    match: { types: ["ooze"] }, use: "Alchemy, glue and acid." },
  { name: "Living Bark", img: "commodities/wood/bark-brown", value: 2, kind: "essence", qty: "cr",
    match: { names: ["awakened tree", "treant", "awakened shrub", "wood woad", "thorny", "blight"] }, use: "Druid foci and wands." },
  { name: "Fungal Spores", img: "commodities/materials/bowl-powder-grey", value: 2, kind: "essence", qty: "cr",
    match: { names: ["shrieker", "violet fungus", "vegepygmy", "myconid", "corpse flower", "gas spore"] }, use: "Poisons and sleeping draughts." },
  { name: "Bog Moss", img: "consumables/plants/fern-lady-green", value: 1, kind: "essence", qty: "cr",
    match: { names: ["shambling mound"] }, use: "Healing poultices." },
  { name: "Fire Mote", img: "magic/earth/orb-lava-orange", value: 25, kind: "essence", qty: "cr",
    match: { names: ["fire elemental", "magmin", "magma mephit", "smoke mephit", "fire snake", "salamander", "efreeti", "azer", "fire giant", "phoenix"], not: ["frost salamander"] },
    use: "Fire potions, torches that burn forever." },
  { name: "Frost Mote", img: "magic/water/orb-ice-glow", value: 25, kind: "essence", qty: "cr",
    match: { names: ["ice mephit", "ice devil", "frost salamander", "frost giant", "winter wolf", "bheur hag"] }, use: "Cold resistance, cooling." },
  { name: "Water Mote", img: "magic/water/orb-water-bubbles-blue", value: 25, kind: "essence", qty: "cr",
    match: { names: ["water elemental", "steam mephit", "leviathan", "marid", "water weird"] }, use: "Water breathing." },
  { name: "Wind Mote", img: "magic/air/fog-gas-smoke-swirling-white", value: 25, kind: "essence", qty: "cr",
    match: { names: ["air elemental", "dust mephit", "djinni", "invisible stalker", "elder tempest", "cloud giant", "storm giant"] },
    use: "Feather fall, flying." },
  { name: "Earth Heart", img: "commodities/stone/geode-raw-tan", value: 25, kind: "essence", qty: "cr",
    match: { names: ["earth elemental", "xorn", "gargoyle", "galeb duhr", "zaratan", "stone giant", "dao", "mud mephit"] }, use: "Stoneskin, earth magic." },
  { name: "Brimstone", img: "commodities/stone/ore-chunk-yellow-brown", value: 5, kind: "essence", qty: "cr",
    match: { types: ["fiend"] }, use: "Fire spells and explosives." },
  { name: "Fiend Ichor", img: "consumables/potions/bottle-round-corked-orante-red", value: 20, kind: "essence",
    match: { types: ["fiend"], names: ["hag"] }, use: "Infernal rites and curses." },
  { name: "Celestial Feather", img: "commodities/materials/feather-white-glowing-beams", value: 50, kind: "essence",
    match: { names: ["deva", "planetar", "solar", "giant eagle", "giant owl"] }, use: "Healing, holy water, scrolls." },
  { name: "Radiant Dust", img: "commodities/materials/bowl-powder-gold", value: 25, kind: "essence", qty: "cr",
    match: { types: ["celestial"] }, use: "Holy water and rites of returning." },
  { name: "Grave Dust", img: "commodities/materials/powder-grey", value: 2, kind: "essence", qty: "cr",
    match: { types: ["undead"], not: INCORPOREAL }, use: "Necromancy, ink of the dead." },
  { name: "Ectoplasm", img: "commodities/materials/slime-white", value: 15, kind: "essence", qty: "cr",
    match: { names: INCORPOREAL }, use: "Ethereal draughts, see the invisible." },
  { name: "Animated Steel", img: "commodities/metal/fragments-steel-ring", value: 10, kind: "essence", qty: "cr",
    match: { names: ["animated armor", "flying sword", "shield guardian", "helmed horror", "bronze scout", "iron cobra", "steel predator", "oaken bolter", "hellfire engine"] },
    use: "Magic weapons." },
  { name: "Enchanted Thread", img: "commodities/cloth/thread-spindle-white-needle", value: 10, kind: "essence",
    match: { names: ["rug of smothering", "animated object", "animated rug"] }, use: "Magic cloaks." },
  { name: "Giant's Hair", img: "commodities/materials/hair-tuft-brown", value: 5, kind: "essence",
    match: { types: ["giant"] }, use: "Strong rope, draughts of giant strength." },
  { name: "Fairy Dust", img: "commodities/materials/bowl-powder-pink", value: 25, kind: "essence", qty: "cr",
    match: { names: ["sprite", "pixie", "quickling", "eladrin", "boggle"] }, use: "Flying, sleep and invisibility draughts." },
  { name: "Glimmer Wing", img: "commodities/biological/wing-insect-blue", value: 15, kind: "essence",
    match: { names: ["sprite", "pixie"] }, use: "Illusions." },
];

/* ---------------------------------------------------------------- */
/*  Trophies of one monster: [name, icon, kind, monsters, CR, legendary, use, more of the match]
/*  monsters: names that fit (whole words); more: names that don't (not), the least CR (minCr). The value follows the
/*  CR (see trophyValue).
/* ---------------------------------------------------------------- */
export const TROPHIES: TrophyRow[] = [
  // SRD 5.2
  ["Aboleth Mucus", "commodities/materials/slime-thick-blue", "essence", ["aboleth"], 10, true, "Water breathing, mind control."],
  ["Nothic's Weeping Eye", "commodities/biological/eye-purple", "trophy", ["nothic"], 2, false, "Arcane sight and divination."],
  ["Babbling Tongue", "commodities/biological/tongue-violet", "trophy", ["gibbering mouther"], 2, false, "Confusion, tongues."],
  // 2.4.0: the grown slaads' (Red 5, Blue 7, Green 8 …), no longer the tadpole's (CR 1/8)
  ["Slaad Tongue", "commodities/biological/tongue-red", "trophy", ["slaad"], 8, false, "Chaos magic, polymorph.", { not: ["tadpole"] }],
  ["Cloaker Wing Membrane", "commodities/biological/wing-lizard-purple", "skin", ["cloaker"], 8, false, "Cloaks of shadow, gliding."],
  ["Basilisk Eye", "commodities/biological/eye-lizard-green", "trophy", ["basilisk"], 3, false, "Flesh to stone and stone salve."],
  ["Medusa's Serpent Lock", "commodities/biological/tail-scaled-green", "trophy", ["medusa"], 6, false, "Petrification, snake charming."],
  ["Cockatrice Beak", "commodities/bones/beak-orange-green", "trophy", ["cockatrice"], 0.5, false, "Antidote to petrification."],
  ["Owlbear Feather", "commodities/materials/feather-damaged-brown", "skin", ["owlbear"], 3, false, "A proud trophy, druid foci."],
  ["Phase Silk", "commodities/cloth/thread-spindle-violet", "venom", ["phase spider"], 3, false, "Blink, misty step, ethereal cloth."],
  ["Rust Monster Antenna", "commodities/biological/antenna-yellow", "trophy", ["rust monster"], 0.5, false, "Rust powder that eats metal."],
  ["Mimic Adhesive", "commodities/materials/slime-brown", "venom", ["mimic"], 2, false, "A glue that almost never lets go."],
  ["Bulette Back Plate", "commodities/metal/armor-plate-reticulated", "skin", ["bulette"], 5, false, "Shields, burrowing boots."],
  ["Purple Worm Stinger", "commodities/biological/stinger-insect-pink", "venom", ["purple worm"], 15, false, "Deadly poison."],
  ["Remorhaz Heat Plate", "commodities/stone/ore-chunk-magma-brown", "skin", ["remorhaz"], 11, false, "Armor that keeps you warm, forge fire."],
  ["Hydra Blood", "consumables/potions/bottle-bulb-corked-glowing-red", "essence", ["hydra"], 8, false, "Regeneration and healing."],
  ["Troll's Regrowing Hand", "commodities/biological/hand-clawed-green", "trophy", ["troll"], 5, false, "Regeneration; keep it in a jar.", { not: ["limb"] }],
  ["Unicorn Horn", "commodities/treasure/horn-spiral-pink", "trophy", ["unicorn"], 5, true, "Cures poison and disease. Taking it is a crime in many lands."],
  ["Pegasus Feather", "commodities/materials/feather-white", "skin", ["pegasus"], 2, false, "Flying, feather fall."],
  ["Couatl Rainbow Feather", "commodities/materials/feather-colored-green", "skin", ["couatl"], 4, false, "Truth and protection."],
  ["Salamander Fire Gland", "commodities/biological/organ-heart-red", "venom", ["salamander"], 5, false, "Fire resistance, flame weapons."],
  ["Hell Hound Tongue", "commodities/biological/tongue-brown", "trophy", ["hell hound"], 3, false, "A draught of fire breath."],
  ["Hag's Heartstone", "commodities/gems/gem-faceted-round-black", "trophy", ["night hag"], 5, false, "Etherealness and dream magic."],
  ["Hag's Gnarled Finger", "commodities/biological/finger-clawed-green-black", "trophy", ["green hag"], 3, false, "Curses and illusions."],
  ["Sea Hag's Eye", "commodities/biological/eye-green-pink", "trophy", ["sea hag"], 2, false, "Scrying."],
  ["Imp Stinger", "commodities/biological/stinger-insect-grey", "venom", ["imp"], 1, false, "Poison, invisibility."],
  ["Rakshasa's Reversed Hand", "commodities/biological/hand-clawed-tan", "trophy", ["rakshasa"], 13, false, "Curses, rites against magic."],
  ["Pit Fiend Horn", "commodities/bones/horn-twisted-brown-red", "trophy", ["pit fiend"], 20, true, "Infernal foci, legendary crafting."],
  ["Balor Ember", "magic/earth/orb-ringed-lava-black-orange", "essence", ["balor"], 19, true, "Fire and flame weapons."],
  ["Vampire Fang", "commodities/bones/teeth-pointed-white", "trophy", ["vampire"], 13, true, "Life drain, command of the undead."],
  ["Lich Dust", "commodities/materials/powder-black", "essence", ["lich", "alhoon"], 21, true, "Necromancy, legendary crafting."],
  ["Embalmed Heart", "commodities/biological/organ-heart-black", "trophy", ["mummy lord", "mummy"], 15, true, "Curses and undead rites."],
  ["Captured Wisp Light", "commodities/materials/glass-orb-blue-gold", "essence", ["will-o'-wisp"], 2, false, "A light that never needs oil; a lure."],
  ["Cube Jelly", "commodities/materials/glass-cube", "essence", ["gelatinous cube"], 2, false, "Something it swallowed is still inside."],
  ["Treant Heartwood", "commodities/wood/log-cut-walnut", "trophy", ["treant"], 9, false, "Staffs and druid foci."],
  ["Shrieker Cap", "consumables/mushrooms/campanulate-bell-shiny-blue", "trophy", ["shrieker"], 0, false, "It still shrieks when touched: an alarm."],
  ["Dryad Blossom", "commodities/flowers/lotus-pink", "essence", ["dryad"], 1, false, "Charm and tree stride."],
  ["Blink Dog Tuft", "commodities/materials/hair-tuft-gold", "skin", ["blink dog"], 0.25, false, "Short teleports."],
  ["Glow Gland", "magic/light/orb-container-orange", "venom", ["giant fire beetle", "fire beetle"], 0, false, "Glows for days after the beetle died."],
  ["Tarrasque Scale", "commodities/bones/fossil-chitin", "skin", ["tarrasque"], 30, true, "Legendary armor."],
  ["Kraken Ink", "consumables/potions/flask-corked-purple-glow", "venom", ["kraken"], 23, true, "Darkness, legendary scrolls."],
  ["Roc Feather", "commodities/materials/feather-orange", "skin", ["roc"], 11, false, "Flying carpets, wind magic."],
  ["Griffon Feather", "commodities/materials/feather-yellow", "skin", ["griffon", "hippogriff"], 2, false, "Fletching, flying."],
  ["Manticore Tail Spike", "commodities/bones/horn-jagged-grey", "trophy", ["manticore"], 3, false, "Darts and arrows."],
  ["Wyvern Stinger", "commodities/biological/stinger-insect-yellow", "venom", ["wyvern"], 6, false, "Strong poison."],
  ["Iron Golem Core", "commodities/metal/ingot-worn-iron", "essence", ["iron golem"], 16, false, "Constructs, poison breath."],
  ["Living Clay", "commodities/stone/clay-handprint", "essence", ["clay golem"], 9, false, "Constructs, regeneration."],
  ["Galvanic Heart", "commodities/biological/organ-heart-pink", "essence", ["flesh golem"], 5, false, "Lightning and constructs."],
  ["Golem Rune Stone", "commodities/treasure/token-runed-circles-grey", "essence", ["stone golem"], 10, false, "Slowing magic, constructs."],
  ["Gargoyle Heartstone", "commodities/stone/stone-chunk-moss-grey", "trophy", ["gargoyle"], 2, false, "Stoneskin."],
  ["Xorn Gizzard", "commodities/gems/gem-fragments-rough-grey", "trophy", ["xorn"], 5, false, "Full of gems it was still digesting."],
  ["Bottled Breeze", "consumables/potions/bottle-round-empty-glass", "essence", ["djinni"], 11, false, "Wind and flying."],
  ["Brass Ember", "commodities/metal/hinge-brass", "essence", ["efreeti"], 11, false, "Fire, brass armor."],
  ["Unseen Essence", "consumables/potions/bottle-bulb-empty-glass", "essence", ["invisible stalker"], 6, false, "Invisibility."],
  ["Paralytic Tentacle", "commodities/biological/tentacle-yellow", "venom", ["carrion crawler"], 2, false, "Paralysing poison."],
  ["Stirge Proboscis", "commodities/biological/mouth-pincer-brown", "trophy", ["stirge"], 0.125, false, "Bloodletting, healer's kits."],
  ["Darkness Sac", "consumables/potions/bottle-bulb-corked-purple", "venom", ["darkmantle"], 0.5, false, "Darkness."],
  ["Behir Lightning Gland", "commodities/treasure/stone-cracked-lightning-blue", "venom", ["behir"], 11, false, "Lightning and storm magic."],
  ["Doppelganger Skin", "commodities/leather/leather-scrap-white", "skin", ["doppelganger"], 3, false, "Disguises, alter self."],
  ["Harpy Song Feather", "commodities/materials/feather-blue-green", "skin", ["harpy"], 1, false, "Charms and instruments."],
  ["Gorgon Breath Sac", "commodities/biological/organ-bladder-red", "venom", ["gorgon"], 5, false, "Petrification."],
  ["Winter Wolf Frost Fang", "commodities/bones/fossil-tooth", "trophy", ["winter wolf"], 3, false, "Cold weapons."],
  ["Lycanthrope Pelt", "commodities/leather/fur-pelt-off-white", "skin", ["werewolf", "werebear", "wereboar", "wererat", "weretiger"], 3, false, "Shapechanging, silver rites."],
  ["Sphinx Riddle Plume", "commodities/materials/feather-stained-glass-blue", "skin", ["sphinx", "androsphinx", "gynosphinx"], 11, true, "Legend lore and divination."],
  ["Angel Tear", "commodities/materials/liquid-droplet-blue", "essence", ["deva", "planetar", "solar"], 10, false, "Resurrection, holy water."],
  // Volo's Guide to Monsters, Mordenkainen's Tome of Foes: when your world has these monsters, the trophies
  // fit by name
  ["Cave Fisher Filament", "commodities/cloth/thread-spindle-white", "venom", ["cave fisher"], 3, false, "A sticky line as strong as rope."],
  ["Froghemoth Tongue", "commodities/biological/tongue-pink", "trophy", ["froghemoth"], 10, false, "Grappling lines, a feast for a village."],
  ["Catoblepas Eye", "commodities/biological/eye-brown-red", "trophy", ["catoblepas"], 5, false, "Necrotic rays."],
  ["Shadow Tar", "commodities/materials/slime-purple", "essence", ["banderhobb"], 5, false, "Shadow magic, darkness."],
  ["Shadow Mastiff Hide", "commodities/leather/fur-blue", "skin", ["shadow mastiff"], 2, false, "Cloaks that melt into the dark."],
  ["Gazer Eye", "commodities/biological/eye-blue", "trophy", ["gazer", "gauth", "spectator"], 6, false, "The small cousin of a much larger eye."],
  ["Death Kiss Tentacle", "commodities/biological/tentacle-purple-white", "trophy", ["death kiss"], 10, false, "Lightning and blood drain."],
  ["Elder Brain Fragment", "commodities/biological/organ-brain-pink-purple", "essence", ["elder brain"], 14, true, "Telepathy, legendary crafting."],
  ["Mind Tentacle", "commodities/biological/tentacle-thorned-green", "trophy", ["ulitharid", "mind flayer", "alhoon", "illithid"], 9, false, "Psionics, mind blasts."],
  ["Bodak Eye", "commodities/biological/eye-brown", "trophy", ["bodak"], 6, false, "A gaze of death."],
  ["Kyuss Worm", "commodities/bones/fossil-larva", "venom", ["spawn of kyuss", "rot grub"], 5, false, "Keep it sealed. Really."],
  ["Annis Iron Claw", "commodities/claws/claws-worn-grey", "trophy", ["annis hag"], 6, false, "Curses and iron charms."],
  ["Graystaff Splinter", "commodities/wood/kindling-stick-grey", "trophy", ["bheur hag"], 7, false, "Flying, winter magic."],
  ["Meenlock Fear Gland", "commodities/biological/pustules-pink", "venom", ["meenlock"], 2, false, "Draughts of fear."],
  ["Redcap's Cap", "equipment/head/hat-belted-simple-brown", "trophy", ["redcap"], 3, false, "It never quite dries."],
  ["Korred Hair", "commodities/materials/hair-braid-gold", "trophy", ["korred"], 7, false, "Woven, it becomes a rope that moves."],
  ["Flail Snail Shell", "commodities/biological/shell-snail.brown", "skin", ["flail snail"], 3, false, "A shield that turns spells aside."],
  ["Ki-rin Horn", "commodities/bones/horn-twisted-beige", "trophy", ["ki-rin"], 12, true, "Holy magic, legendary crafting."],
  ["Corpse Flower Bloom", "commodities/flowers/buds-black-red", "essence", ["corpse flower"], 8, false, "Necromancy; the smell stays."],
  ["Memory Gel", "commodities/materials/slime-yellow", "essence", ["oblex"], 5, false, "It still holds memories of those it ate."],
  ["Cranium Rat Brain", "commodities/biological/organ-brain-pink", "essence", ["cranium rat"], 0, false, "Telepathy, a little."],
  ["Phoenix Feather", "commodities/materials/feather-white-glowing-fire", "skin", ["phoenix"], 16, true, "Rebirth, legendary crafting."],
  ["Storm Pearl", "commodities/gems/pearl-storm", "essence", ["elder tempest"], 23, true, "Storms, legendary crafting."],
  ["Leviathan Pearl", "commodities/gems/pearl-water", "essence", ["leviathan"], 20, true, "Tides, legendary crafting."],
  ["Zaratan Shell Fragment", "commodities/stone/boulder-grey", "skin", ["zaratan"], 22, true, "A shield as heavy as a mountain."],
  ["Frost Gland", "magic/water/heart-ice-freeze", "venom", ["frost salamander"], 9, false, "Cold weapons."],
  ["Archfiend Essence", "magic/unholy/orb-swirling-pink", "essence",
    ["baphomet", "demogorgon", "fraz-urb'luu", "graz'zt", "juiblex", "orcus", "yeenoghu", "zuggtmoy", "bael", "geryon", "hutijin", "moloch", "titivilus", "zariel"],
    26, true, "The power of a lord of the Lower Planes. Legendary crafting.", { minCr: 20 }],
  ["Seasonal Blossom", "commodities/flowers/blooms-purple", "essence", ["eladrin"], 10, false, "Fey magic of the four seasons."],
  ["Giant Strider Fire Plume", "commodities/materials/feather-red", "skin", ["giant strider"], 1, false, "Fire resistance."],
  // Monster Manual (2014): monsters that are not in the SRD; neutral names for the items
  ["Antimagic Eye", "commodities/biological/eye-blue-gold", "trophy", ["beholder", "death tyrant", "beholder zombie"], 13, true, "The great central eye: where it looks, magic fails."],
  ["Shimmering Hide", "commodities/leather/fur-pelt-spotted-brown", "skin", ["displacer beast"], 3, false, "A cloak that is never quite where it seems."],
  ["Burrower Mandible", "commodities/bones/bone-jaw-teeth-brown", "trophy", ["umber hulk"], 5, false, "Digging tools that bite through rock."],
  ["Horror Hook", "commodities/claws/claw-insect-grey", "trophy", ["hook horror"], 3, false, "Climbing hooks, and a fearsome weapon."],
  ["Devourer Brain", "commodities/biological/organ-brain-red", "essence", ["intellect devourer"], 2, false, "Psionics; it still twitches."],
  ["Jeweled Skull", "commodities/bones/skull-white-purple", "trophy", ["demilich"], 18, true, "Soul-trapping gems, legendary crafting."],
  ["Ever-Burning Skull", "commodities/bones/skull-hollow-orange", "trophy", ["flameskull"], 4, false, "A lantern of green fire that needs no oil."],
  ["Peryton Feather", "commodities/materials/feather-black-blue", "skin", ["peryton"], 2, false, "Arrows that seek the heart."],
  ["Cyclops Eye", "commodities/biological/eye-simple-blue", "trophy", ["cyclops"], 6, false, "Omens and far sight."],
  ["Faerie Dragon Scale", "commodities/gems/gem-fragments-purple", "skin", ["faerie dragon"], 1, false, "Euphoria and colourful illusions."],
  ["Phylactery Shard", "commodities/gems/gem-shattered-teal", "essence", ["dracolich"], 17, true, "What bound a dragon's soul. Legendary crafting."],
  ["Shadow Scale", "commodities/metal/plating-metal-steel-purple", "skin", ["shadow dragon"], 13, false, "Armor that drinks the light."],
  ["Hellfire Ember", "magic/unholy/orb-glowing-purple", "essence", ["death knight"], 17, false, "Unholy fire, cursed blades."],
  ["Wail in a Bottle", "commodities/materials/glass-orb-teal", "essence", ["banshee"], 4, false, "Let it out and everyone hears it."],
  ["Grell Beak", "commodities/bones/beak-hooked-red", "trophy", ["grell"], 3, false, "Paralysing poison, sharp tools."],
  ["Yeti Claw", "commodities/claws/claws-white", "trophy", ["yeti", "abominable yeti"], 3, false, "Cold weapons, climbing gear."],
  ["Empyrean Ichor", "magic/holy/chalice-glowing-gold", "essence", ["empyrean"], 23, true, "The blood of a god's child. Legendary crafting."],
];

/** 2.4.0: value of a plain trophy, 2 gp a CR (1 gp at least), doubled for legendary creatures: a curiosity like the
 *  other materials (what a magical one is worth: Beaver's Imbued Gear) */
export function trophyValue(cr: number, legendary: boolean): number {
  const value = Math.max(1, Math.round(2 * (Number(cr) || 0)));
  return legendary ? value * 2 : value;
}
/** rarity of an item by its value (dnd5e rarity keys): everything has one, the cheap ones are common */
export function rarityOf(value: number): string {
  if (value < 100) return "common";
  if (value < 500) return "uncommon";
  if (value < 5000) return "rare";
  if (value < 25000) return "veryRare";
  return "legendary";
}

/** all harvest materials, trophies included, with their final value and full icon path */
export function allMaterials(): Material[] {
  const trophies = TROPHIES.map(([name, img, kind, names, cr, legendary, use, more]): Material => ({
    name, img, kind, value: trophyValue(cr, legendary), cr, legendary, trophy: true, match: { names, ...more }, use,
  }));
  return [...MATERIALS, ...trophies].map((m) => ({ ...m, img: m.img.startsWith("icons/") ? m.img : `icons/${m.img}.webp` }));
}

/** dragon age from the name: how many scales, and the chance of a heartstone */
export const DRAGON_AGE: DragonAge[] = [
  { word: "wyrmling", scales: null, heartstone: 0 },
  { word: "young", scales: { chance: 0.5, formula: "1d4" }, heartstone: 0 },
  { word: "adult", scales: { chance: 0.75, formula: "2d6" }, heartstone: 0.25 },
  { word: "ancient", scales: { chance: 1, formula: "3d6+3" }, heartstone: 1 },
];
