# Beaver's Looting

![Latest Release](https://img.shields.io/github/v/release/AngryBeaver/beavers-looting)
![Foundry Core Compatible Version](https://img.shields.io/endpoint?url=https%3A%2F%2Ffoundryshields.com%2Fversion%3Fstyle%3Dflat%26url%3Dhttps%3A%2F%2Fgithub.com%2FAngryBeaver%2Fbeavers-looting%2Freleases%2Flatest%2Fdownload%2Fmodule.json)
![Foundry Systems](https://img.shields.io/endpoint?url=https%3A%2F%2Ffoundryshields.com%2Fsystem%3FnameType%3Draw%26showVersion%3D1%26style%3Dflat%26url%3Dhttps%3A%2F%2Fgithub.com%2FAngryBeaver%2Fbeavers-looting%2Freleases%2Flatest%2Fdownload%2Fmodule.json)
![Download Count](https://img.shields.io/github/downloads/AngryBeaver/beavers-looting/total?color=green)

Search and harvest dead creatures (dnd5e). Right-click a dead creature next to your token:
- **Search the Body**: coins by challenge rating, sometimes a gem or a curio.
- **Butcher**, **Skin**, **Take Trophies**, **Extract Venom**, **Draw Essence**: meat, hides, fur, scales, bones,
  horns, venom, silk, motes of the elements, ichor, dust, and the trophies of 111 special monsters.

Only what fits the creature is offered: a bear gives meat, a pelt, bones, fangs and claws; a giant spider venom and
silk; a fire elemental a fire mote; a bandit coins. Each body can be searched once, and each harvest gets one try.

![token-menu.png](media/token-menu.png)

Built on [Beaver's Crafting](https://github.com/AngryBeaver/beavers-crafting) (4.20.0 or newer): every action is a
recipe started from a token, see [Activation](https://github.com/AngryBeaver/beavers-crafting#activation).

## Contents
Three compendiums in the folder "Beaver's Looting":

| Compendium | Folder | Contents |
|---|---|---|
| **Looting** | Recipes | 1 recipe: Search the Body |
| | AnyOf | 1 AnyOf: a dead creature to search (what the recipe needs) |
| | Loot / Gems | 20 gems in five values: 10, 50, 100, 500 and 1000 gp |
| | Loot / Curios | 10 curios: small things people carry |
| **Loot Tables** | | 6 roll tables: a gem of each value, a curio |
| **Harvesting** | Recipes | 5 recipes: Butcher, Skin, Take Trophies, Extract Venom, Draw Essence |
| | AnyOf | 5 AnyOfs: a dead creature to butcher, to skin … (what the recipes need) |
| | Trinkets / Meat | 11 kinds of meat |
| | Trinkets / Hides, Furs and Scales | 23 hides, furs, feathers and scales (10 dragon colours) |
| | Trinkets / Bones, Horns and Teeth | 16 bones, teeth, claws, horns and tusks, the dragon heartstone |
| | Trinkets / Venoms, Glands and Silk | 6 venoms, glands, silk and ink |
| | Trinkets / Essences | 23 motes of the elements, ichor, dust and blood |
| | Trinkets / Monster Trophies | 111 trophies of special monsters |

In all: 6 recipes, 6 AnyOfs, 6 roll tables, 220 items (30 loot, 190 trinkets), each with a price and a rarity.
The recipes use the AnyOfs from the compendium: import only the folders **Recipes**.

## Getting started
1. Install and enable Beaver's Crafting and Beaver's Looting.
2. Import the recipes into your world: open the compendiums **Looting** and **Harvesting** (folder "Beaver's
   Looting"), right-click their folder **Recipes** and import it. The crafting only uses recipes of the world.
3. Let your players see the imported recipes: permission **Limited** or **Observer** for players.
4. A creature is dead when its hit points are 0 (or it has the status Dead). Stand next to it, right-click it and
   pick what to do. Who does it: your selected token, otherwise your character.

The recipes are in the crafting folder **Loot**. They are only started from a token: the crafting window does not
list them otherwise.

![token-menu-search.png](media/token-menu-search.png)

The crafting window opens with the recipe and the body filled in. It shows what the body gives for sure; chances
(gems, curios, dragon scales, heartstones) are rolled when you start.

![search-window.png](media/search-window.png)

**When the loot arrives** depends on Beaver's Crafting's setting *Time to craft*:
- **by interaction** (default): the action goes into the Crafting tab of your character; click its progress to roll
  the check, then everything arrives, the coins too.
- **instantly**: the check is rolled and everything arrives at once.

The body is marked the moment you start: it can't be searched (or harvested that way) again, by no one.

![chat-search.png](media/chat-search.png)

Players can search and harvest the Gamemaster's creatures; a Gamemaster must be online, their client marks the body.

## Search the Body
Humanoids, creatures with individual treasure (dnd5e 2024), and folk of other types (kobolds, goblins, gnolls,
merfolk, lycanthropes, vampires …). A dragon's or a basilisk's treasure is its hoard, not in its pockets.

| Challenge rating | Coins | Gem | Curio |
|---|---|---|---|
| 0–4 | 2d8 gp | 15%, worth 10 gp | 30% |
| 5–10 | 3d6 × 10 gp | 25%, worth 50 gp | 30% |
| 11–16 | 3d6 × 10 pp | 35%, worth 100 gp | 20% |
| 17+ | 3d6 × 100 pp | 50%, worth 500 gp | 10% |

- The coins go into the purse, a chat message tells how many.
- **Gems**: 20 gems of our own in five values (10, 50, 100, 500, 1000 gp), rolled from the tables of the compendium
  **Loot Tables**.
- **Curios**: small things people carry: a gold tooth, a love letter, a signet seal, bone dice …
- The creature's own gear stays on the body: take what you like.

![compendium-looting.png](media/compendium-looting.png) ![compendium-tables.png](media/compendium-tables.png)

## Harvesting
| Recipe | Gives | Check (one try) |
|---|---|---|
| Butcher | meat, one kind per body; more portions the larger the creature | Survival, DC by size (Tiny 8 … Gargantuan 16) |
| Skin | a hide, fur, feathers or chitin; dragons give scales | Survival, DC by size |
| Take Trophies | bones, fangs, claws, horns, tusks, and the trophies of special monsters | Survival or Medicine, DC by challenge rating (10, 13, 16, 19) |
| Extract Venom | venom, glands, silk, ink: one dose | Nature or the Poisoner's Kit, DC by challenge rating + 2 |
| Draw Essence | motes of the elements, ichor, dust, dragon blood; more the higher the challenge rating | Arcana; fiends, celestials and undead Religion; plants, oozes and beasts Nature |

Fail the check and that part of the body is ruined: it can't be tried again.

![trophy-window.png](media/trophy-window.png)

**Dragons**: no scales from a wyrmling; a young dragon gives 1d4 scales half of the time, an adult 2d6 most of the
time, an ancient 3d6 + 3 always. Adult and ancient dragons may carry a **Dragon Heartstone**.

**Trophies of special monsters** (111): an aboleth's mucus, a basilisk's eye, an owlbear's feather, a rust monster's
antenna, a troll's regrowing hand, a unicorn's horn, a vampire's fang, a beetle's glow gland, a tarrasque's scale …
- From the dnd5e SRD.
- From the Monster Manual (2014), Volo's Guide to Monsters and Mordenkainen's Tome of Foes: when your world has those
  monsters (e.g. imported with [Beaver's Beyond Parser](https://github.com/AngryBeaver/beavers-beyond-parser) from the
  books you own on D&D Beyond), their trophies fit by name: the antimagic eye of a beholder, the shimmering hide of a
  displacer beast, a froghemoth's tongue, a redcap's cap, a flail snail's shell …

![compendium-trophies.png](media/compendium-trophies.png) ![compendium-harvesting.png](media/compendium-harvesting.png)

All 190 trinkets are in the compendium **Harvesting**, folder **Trinkets**, sorted by what gives them. Each has a price and a rarity,
says what it is good for and which creatures give it: ingredients for your own recipes. The value of a trophy
follows the challenge rating of its monster, doubled for legendary ones; the rarity follows the value.

![item-trophy.png](media/item-trophy.png)

The loot lands in the inventory as dnd5e loot (gemstone, treasure, material):

![inventory.png](media/inventory.png)

## How a creature is recognized
By its name (actor and token, whole words: "Giant Wolf Spider" is a spider), its type, size and challenge rating.
Renamed tokens keep the name of their actor. A creature the rules don't know gives what its type gives (beasts
bones and meat, fiends brimstone, undead grave dust …).

The Gamemaster can make a body searchable and harvestable again:
```js
game.modules.get("beavers-looting").api.reset(canvas.tokens.controlled[0])
```

## Good to know
- The marks (searched, butchered …) are on the token: a new token of the same actor is a new body.
- The results are the items of this module's compendiums, found by name.
- Icons are Foundry's own. Numbers, names and texts are our own, nothing is copied from a book.

## Development
```bash
pnpm install
pnpm typecheck    # TypeScript check (src and tools)
pnpm generate     # writes packs-src from the rules in src/data.ts (Node runs the .ts tools directly)
pnpm build        # into dist
pnpm devbuild     # into the Foundry modules folder set as "devDir" in package.json
node tools/report.ts [more-monsters.json] [--all]   # what every SRD monster gives
```

## License
[MIT](LICENSE)
