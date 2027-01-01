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

A click starts it, no window, no dice: a harvest simply succeeds. **Checks are opt-in**: turn on the world setting
*Harvest with a check* and every harvest asks for its check (Survival, Medicine, Nature, Arcana, Religion or the
Poisoner's Kit); a failed check gives nothing.


![token-menu.png](media/token-menu.png)

Built on [Beaver's Crafting](https://github.com/AngryBeaver/beavers-crafting) (5.8.0 or newer): every action is a
recipe started from a token, see [Activation](https://github.com/AngryBeaver/beavers-crafting#activation). The body is
a cost of the recipe used up once ([A body in Cost](https://github.com/AngryBeaver/beavers-crafting#a-body-in-cost)):
crafting marks the token, so a searched or harvested body is no longer offered for that action.

## With Beaver's Imbued Gear (recommended)
With [Beaver's Imbued Gear](https://github.com/AngryBeaver/beavers-imbued-gear) enabled, bodies give more:
- **Search the Body** also finds gear now and then: a creature of humanoid form drops a weapon, armor or a ring,
  amulet, cloak, boots … that may come with sockets, rolled by the creature's challenge rating.
  Search the Body is then also offered on creatures that carry gear but no coins (a troll, a medusa).
- **Draw Essence** gives essences to put in those sockets, besides the motes and dusts, on any dead creature: part of
  what a body is worth comes as essences of what the creature stands out for (a troll's Renewal, a red dragon's Fire
  Ward). One try: with checks on, a failed check loses them.
- The loot of a body is rolled once, by whichever of the two comes first: Search the Body gives the coins left and the
  gear, Draw Essence the essences; either order gives the same. The chat card shows the sockets of the gear found.
- **Trophies** (Take Trophies, and a trophy from Skin or Draw Essence) carry the challenge rating of the body they came
  from and whether it was met alone. Imbued Gear (1.6.0 or newer) rolls by them whether a trophy is magical: the
  mightier the body, the likelier; a creature met alone (legendary, in its lair, or the only one of its kind in the
  fight) more so.

![chat-search-gear.png](media/chat-search-gear.png) ![chat-essence.png](media/chat-essence.png)

The rules and tables are in Imbued Gear's compendium journal "Rules".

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
The recipes are used from the compendiums, nothing to import.

## Getting started
1. Install and enable Beaver's Crafting and Beaver's Looting.
2. Players can use the recipes when they may see the compendiums **Looting** and **Harvesting** (folder "Beaver's
   Looting"; their ownership, set in the Compendium sidebar). Nothing to import.
3. Upgrading from Beaver's Looting 1.x: **delete the recipes you imported into the world before** (Search the Body,
   Butcher, Skin, Take Trophies, Extract Venom, Draw Essence). A world recipe with the same name replaces the
   compendium's, also for players who can't see it: the old version would stay.
4. A creature is dead when its hit points are 0 (or it has the status Dead). Stand next to it, right-click it and
   pick what to do. Who does it: your selected token, otherwise your character.

The recipes are in the crafting folder **Loot**. They are only started from a token: the crafting window does not
list them otherwise.

![token-menu-search.png](media/token-menu-search.png)

**A click starts it**: picking one in the menu starts it at once, without the crafting window (a ⚡ in the menu).
A harvest needs no check: it simply succeeds, nothing is rolled. Checks are yours to turn on: world setting *Harvest
with a check*. Then the menu shows the check under each name, and the window opens when there is something to
choose: Take Trophies asks for Survival or Medicine.

![token-menu-atonce.png](media/token-menu-atonce.png) ![token-menu-checks.png](media/token-menu-checks.png)

*Left: by default, no checks. Right: with Harvest with a check.*

When it opens, the crafting window shows the recipe with the body filled in. A search shows a **?** for what the body carries (none when it carries nothing but dropped items): it is
rolled when you start. A harvest shows all it can give, a chance marked *(maybe)* (an adult dragon's scales, a
heartstone); the dice are rolled when you start.

![search-window.png](media/search-window.png)

**When the loot arrives**: at once. The check (if on) is rolled and everything arrives, the coins too, whatever Beaver's
Crafting's setting *Time to craft* is. The chat card lists all of it (or says *Nothing found*), and so does the
crafting kept on the actor.

The body is marked the moment you start: it can't be searched (or harvested that way) again, by no one.

![chat-search.png](media/chat-search.png)

Players can search and harvest the Gamemaster's creatures; a Gamemaster must be online, their client marks the body.

## Search the Body
Humanoids, creatures with individual treasure (dnd5e 2024), and folk of other types (kobolds, goblins, gnolls,
merfolk, lycanthropes, vampires …). A dragon's or a basilisk's treasure is its hoard, not in its pockets.

| Challenge rating | Gem | Curio |
|---|---|---|
| 0–4 | 15%, worth 10 gp | 30% |
| 5–10 | 25%, worth 50 gp | 30% |
| 11–16 | 35%, worth 100 gp | 20% |
| 17+ | 50%, worth 500 gp | 10% |

- **Coins**: what a body is worth grows with each challenge rating, up to 30, through the averages of the DMG's (2024)
  Random Individual Treasure at the middle of its ranges; above CR 20 a quarter more for each. Then the body's luck:
  1d6 × 1d6 / 12.25, from nearly nothing to almost three times as much. It comes in mixed coins: most in the largest
  coin that fits, up to about 200 of the next, some small change.

  | CR | 0 | 1 | 4 | 5 | 10 | 11 | 16 | 17 | 20 | 24 | 30 |
  |---|---|---|---|---|---|---|---|---|---|---|---|
  | Worth on average (gp) | 5 | 7 | 23 | 34 | 255 | 388 | 2,330 | 3,146 | 7,745 | 19,653 | 74,970 |

  Bodies of CR 1: "9 gp, 46 sp, 31 cp", "3 gp, 4 sp, 8 cp"; of CR 17: "630 pp, 119 gp, 23 sp", "67 pp, 100 gp, 6 sp".
- The coins, gems, curios and what other modules add are the results of the search: its chat card lists them, or
  says "Nothing found".
- A body's loot is rolled once, by its first search or harvest that takes from it (other modules may add to it), and
  kept on the token; a Gamemaster's reset (Reset crafting) rolls it anew.
- **Gems**: 20 gems of our own in five values (10, 50, 100, 500, 1000 gp), rolled from the tables of the compendium
  **Loot Tables**.
- **Curios**: small things people carry: a gold tooth, a love letter, a signet seal, bone dice …
- The creature's own gear stays on the body: take what you like.

![compendium-looting.png](media/compendium-looting.png) ![compendium-tables.png](media/compendium-tables.png)

## Harvesting
| Recipe | Gives | Check (one try; setting *Harvest with a check*) |
|---|---|---|
| Butcher | meat, one kind per body; more portions the larger the creature | Survival, DC by size (Tiny 8 … Gargantuan 16) |
| Skin | a hide, fur, feathers or chitin; dragons give scales | Survival, DC by size |
| Take Trophies | bones, fangs, claws, horns, tusks, and the trophies of special monsters | Survival or Medicine, DC by challenge rating (10, 13, 16, 19) |
| Extract Venom | venom, glands, silk, ink: one dose | Nature, or the Poisoner's Kit when you carry one, DC by challenge rating + 2 |
| Draw Essence | motes of the elements, ichor, dust, dragon blood; more the higher the challenge rating | Arcana; fiends, celestials and undead Religion; plants, oozes and beasts Nature |

Without the setting there is no check: the harvest succeeds. With it, fail the check and that part of the body is
ruined: it can't be tried again.

![skin-window.png](media/skin-window.png) ![trophy-window.png](media/trophy-window.png)

**Dragons**: no scales from a wyrmling; a young dragon gives 1d4 scales half of the time, an adult 2d6 most of the
time, an ancient 3d6 + 3 always. Adult and ancient dragons may carry a **Dragon Heartstone**.

**Trophies of special monsters** (111): an aboleth's mucus, a basilisk's eye, an owlbear's feather, a rust monster's
antenna, a troll's regrowing hand, a unicorn's horn, a vampire's fang, a beetle's glow gland, a tarrasque's scale …
- From the dnd5e SRD.
- From the Monster Manual (2014), Volo's Guide to Monsters and Mordenkainen's Tome of Foes: when your world has those
  monsters, their trophies fit by name: the antimagic eye of a beholder, the shimmering hide of a
  displacer beast, a froghemoth's tongue, a redcap's cap, a flail snail's shell …

![compendium-trophies.png](media/compendium-trophies.png) ![compendium-harvesting.png](media/compendium-harvesting.png)

All 190 trinkets are in the compendium **Harvesting**, folder **Trinkets**, sorted by what gives them. Each has a price and a rarity,
says what it is good for and which creatures give it: ingredients for your own recipes. The value of a trophy
follows the challenge rating of its monster, doubled for legendary ones; the rarity follows the value.

![item-trophy.png](media/item-trophy.png)

The loot lands in the inventory as dnd5e loot (gemstone, treasure, material):

![inventory.png](media/inventory.png)

## The Loot section of the NPC sheet
The Gamemaster sees a **Loot** section on every NPC sheet, under Treasure:
- What a dead body of it allows: Search the Body, Butcher, Skin, Take Trophies, Extract Venom, Draw Essence (only
  those it allows).
- **Search the Body** is yours to decide: a click cycles *by the rules* → *always* → *never*, for every body of the
  actor. *Always*: it is searched like a creature that carries coins (with Beaver's Imbued Gear: and gear).
- **Drop items** onto the section: a search of the body finds them, besides what it rolls. They are known: the
  crafting window lists them as soon as the body is picked, the search's chat card too. They don't go into the
  NPC's inventory (its items are made for its stat block and are never looted). Dropped on a token's sheet (an
  unlinked token): that body only; on the actor from the sidebar: every body of it. The complete item is kept: it is
  found as it was dropped, even if the original is changed or deleted later. The ✕ removes
  one. A body with items to find can always be searched.

![loot-section.png](media/loot-section.png)

Who searched or harvested a body, and its reset, are in Beaver's Crafting's **Crafting** section on the same sheet
(below Loot, once a body was searched or harvested): "Search the Body: Aria · Skin: Bram", and **Reset crafting**: the
body can be searched and harvested again, its loot is rolled anew, and the dropped items are found again. Crafting's
setting *Crafting section: who used a body* hides the names.

## How a creature is recognized
By its name (actor and token, whole words: "Giant Wolf Spider" is a spider), its type, size and challenge rating.
Renamed tokens keep the name of their actor. A creature the rules don't know gives what its type gives (beasts
bones and meat, fiends brimstone, undead grave dust …).

The Gamemaster can make a body searchable and harvestable again with **Reset crafting** on its sheet, or by a macro:
```js
game.modules.get("beavers-looting").api.reset(canvas.tokens.controlled[0])
```

## Loot goes to the party
With Beaver's Crafting 5.7.0 or newer and a shared inventory, all loot goes into it: the coins and items of a search,
the materials, trophies and essences of a harvest. The shared inventory is [Beaver's Party
Stash](https://github.com/AngryBeaver/beavers-party-stash), or a party actor, as Beaver's Crafting's setting *Shared
inventory* says. The Gamemaster can then hand it out fairly. With Party Stash the stash's log shows who looted what
("Anna added 7 Gold · Search the Body"); loot counts in no member's balance.

- Without a shared inventory, or for a looter outside the party, it goes to the looter.
- The recipes are set to *Results go to: The shared inventory*. To keep loot with the looter, set it back to the
  crafter on a world copy of a recipe (only that recipe), or set *Shared inventory* to *None* (all of crafting).

## Good to know
- The marks (searched, butchered …) are on the token: a new token of the same actor is a new body.
- The results are the items of this module's compendiums, found by name.
- Icons are Foundry's own. Numbers, names and texts are our own, nothing is copied from a book.

## For module developers
`game.modules.get("beavers-looting").api`: `canLoot(actor, token)`, `canHarvest(kind, actor, token)`,
`lootOf(actor, token)` (a body's loot: kept, else rolled now), `reset(token or actor)`, `describe(actor)`,
`searchable(actor, token)` (by the rules or the Gamemaster's pin), `searchPin(actor)` ("always", "never" or none),
`fixedItems(actor, token)` (the items dropped on its sheet: BSI components with the complete item as `jsonData`). The pin is the flag `beavers-looting.search` of the actor.

Two hooks let a module add to what bodies give, without this module knowing it
([Beaver's Imbued Gear](https://github.com/AngryBeaver/beavers-imbued-gear) uses them):
```js
// a body's loot is rolled (once): take from its worth, add items (Search the Body gives them) and essences (Draw Essence)
// loot = { worth, coins: {}, carries, items: [], essences: [] }; worth in gp: what is left of it becomes the coins
// (mixed coins, after the hook); carries false: no coins
// an entry: a reference { uuid, name, img, qty, flags?, component? }, a result of the crafting (its chat card shows it;
// flags go onto the created item, Beaver's Crafting 5.3.2; component: a BSI component, the item is created from its
// jsonData, as for the items dropped on the sheet), or item data (created when it succeeds)
Hooks.on("beavers-looting.loot", (body, loot, waitFor) => {
  // body = { actor, token, info }; waitFor(promise): the loot waits for it
  if (body.info.type === "dragon") loot.items.push({ uuid: MY_DRAGON_TROPHY_UUID, name: "Dragon Trophy", img: "…", qty: 1 });
});
// offer the search or a harvest ("loot", "butcher", "skin", "trophy", "venom", "essence") on a body the rules don't
Hooks.on("beavers-looting.offer", (kind, body, answer) => {
  if (kind === "essence" && body.info.type === "beast") answer.offer = true;
});
```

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
