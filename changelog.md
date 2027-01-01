# Changelog

## 2.6.0
- **Who looted a body is Beaver's Crafting's now** (needs Beaver's Crafting 5.8.0): the body is a cost of the six
  recipes, used up once, no longer a requirement. Crafting marks the token, offers a searched or harvested body no more
  for that action, and shows the Gamemaster on the NPC sheet, in its **Crafting** section below Loot, who did what
  ("Search the Body: Aria · Skin: Bram"). A failed harvest still uses the body up (one try).
- **Reset Loot** and the line "Searched by …" are gone from the Loot section, and the setting *Loot section: who
  searched*: **Reset crafting** in the Crafting section resets the body (its loot is rolled anew, the dropped items
  are found again), crafting's setting *Crafting section: who used a body* hides the names. `api.reset(body)` does the
  same.
- Bodies searched or harvested before keep being used up: their marks are moved to Beaver's Crafting once, when the
  Gamemaster logs in. The looter is found by name among the actors; one not found stays used up without a name.
- Your own copy of a recipe (a world item) still has the body in Required and no longer marks it: delete the copy, or
  move its body line from Required to Cost.

## 2.5.0
- **Loot goes to the party:** with Beaver's Crafting 5.7.0 or newer and a shared inventory (Beaver's Party Stash, or a
  party actor: Beaver's Crafting's setting *Shared inventory*), everything a search or harvest gives goes there: coins,
  items, gems, curios, materials, trophies and essences. The recipes are set to *Results go to: The shared inventory*.
  Without a shared inventory, or for a looter outside the party, it goes to the looter as before.
- To keep loot with the looter: set *Results go to* of a recipe back to the crafter (a world copy of the recipe), or
  set Beaver's Crafting's *Shared inventory* to *None*.
- Recommends Beaver's Party Stash (1.1.0 or newer).

## 2.4.0
- **Trophies are worth far less plain:** 2 gp a CR (1 gp at least), doubled for a legendary creature (were 5 gp to
  50,000 gp). A trophy is priced by the creature it was taken from, and its description says so: "Taken from Owlbear
  (CR 3)." With Beaver's Imbued Gear a magical one costs its power on top.
- A trophy taken from a body is never stacked onto another of its kind (each has its own creature and price).
- With Beaver's Imbued Gear 1.6.0 or newer: a trophy taken from a body (Take Trophies, Skin, Draw Essence) carries the
  body's challenge rating and whether it was met alone (`flags["beavers-imbued-gear"].cr`, `.solo`). Imbued Gear rolls
  by them whether the trophy is magical; before, it went by the trophy's own monster and the Gamemaster typed the CR.
- **Slaad Tongue** (was Slaad Tadpole Tongue): the trophy of the grown slaads (Red, Blue, Green …), CR 8, no longer of
  the tadpole. With Beaver's Imbued Gear it needs 1.6.1 or newer.
- A trophy only from the monster it belongs to: a Troll Limb gives no Troll's Regrowing Hand, the Archfiend Essence
  comes only from a creature of CR 20 or more (not from a Minotaur of Baphomet).

## 2.3.0
- Needs Beaver's Crafting 5.5.0 or newer.
- A click starts it: every recipe (Search the Body, Butcher, Skin, Take Trophies, Extract
  Venom, Draw Essence) starts the moment you pick it in the token menu, without the crafting window. The menu shows the
  check under the name (with checks on). The window still opens when there is something to choose (with checks on,
  Take Trophies: Survival or Medicine).
- A harvest needs no check by default: it simply succeeds and gives what the body has, nothing is rolled. The checks
  (Survival, Medicine, Nature, Arcana, Religion, the Poisoner's Kit) are opt-in: world setting *Harvest with a check*.
  Before, every harvest had its check.

  ![token-menu-atonce.png](media/token-menu-atonce.png) ![token-menu-checks.png](media/token-menu-checks.png)
- The body is the token that was chosen (Beaver's Crafting names it): a search or harvest started on a client
  without a canvas (a mobile with Beaver's Mobile Pawn, `craft(…, { token })`) marks the body; of a linked actor with
  several tokens the chosen one, not the first.

## 2.2.0
- The Loot section of the NPC sheet, for the Gamemaster, under Treasure: what a dead body of it allows (Search the Body,
  Butcher, Skin …, only those). Search the Body by the rules, always or never (a click; for every body of the actor).
  Items dropped onto the section are found by the search, besides what it rolls (known: the recipe's preview lists
  them, a "?" only when something is rolled; the search's chat card lists them), never put in the NPC's inventory: on
  a token's sheet for that body, on the actor for every body of it. **Reset Loot** once a body was searched or
  harvested, with who did it (setting *Loot section: who searched*). A dropped item is kept as a BSI component with
  the complete item (`jsonData`): found as it was dropped, even if the original is changed or deleted later.
- API: `searchable`, `searchPin`, `fixedItems`. A loot entry may carry a BSI `component`.

## 2.1.1
- More creatures carry coins: besides humanoids and creatures with individual treasure, also every creature with a
  treasure of the Monster Manual 2024 (Arcana, Armaments, Implements, Relics) and every thinking creature (Intelligence 8
  or more, or speaking a language; "understands … but can't speak" is no language). Treasure "Any" (mostly the hoard of
  a lair) counts only for thinking creatures. A Nothic, a Mind Flayer or a dragon (many take the shape of people) gives coins now; a wyvern does not think. Never any coins: beasts,
  plants, constructs, oozes, elementals; animals, also talking or clever ones (giant eagle, pegasus, worg, unicorn,
  pseudodragon …); creatures without a body to search (ghost, specter, wraith, banshee, will-o'-wisp …) and swarms.

## 2.1.0
- Recommends Beaver's Imbued Gear (README): with it a body also drops gear with sockets, and Draw Essence gives
  essences.
- Coins: what a body is worth grows with each challenge rating, up to 30, through the averages of the DMG 2024 (Random
  Individual Treasure) and a quarter more for each CR above 20; times the body's luck (1d6 × 1d6 / 12.25: nearly
  nothing to almost three times as much); in mixed coins (most in the largest that fits, some of the next, small
  change). Before, one formula per range of challenge ratings (the values of 2014), in one coin.
- A body's loot is rolled once, by its first search or harvest, and kept on its token (a reset rolls it anew).
- For modules: the hooks `beavers-looting.loot` (add to a body's loot: take from its worth, items for the search, essences for
  Draw Essence) and `beavers-looting.offer` (offer the search or a harvest on more creatures); `api.lootOf`. Every
  recipe of the compendiums gives what modules added when it succeeds (the code `finish`).
- All a search gives is a result of the crafting: the coins, gems, curios and what modules add show on its chat card
  and with the crafting on the actor; a body with nothing says "Nothing found" there. Before, the coins came in a
  chat message of their own. The crafting window shows a "?" before the search (it is rolled when it starts).
- The crafting window shows all a harvest can give, a chance marked "(maybe)" (an adult dragon's scales, 75 %);
  before, only what it gives for sure, so a skin of an adult dragon showed nothing.

## 2.0.2
- Needs Beaver's Crafting 5.1.4 or newer: it tells the Gamemaster about old copies of the recipes in the world, for
  all Beaver's modules in one short dialog (before, each module asked on its own). It also finds copies without a
  record of their compendium (by name) and copies imported with Foundry 11; a long list scrolls.

## 2.0.1
### Older recipes in your world
- Also finds older copies that have no record of the compendium they came from (made by hand or imported long ago):
  by their name. Copies imported with Foundry 11 are recognized as well.
- A long list scrolls in the dialog: the buttons stay on screen, also when every recipe is an older copy.
- "Delete it" / "Keep it" when there is only one.

## 2.0.0
### On Beaver's Crafting 5.0
- Needs Beaver's Crafting 5.1.2 or newer: the recipes are used from the compendiums, nothing to import.
- The recipes are stored in the shape of Beaver's Crafting 5.0 and their code uses its API (`ctx`). The setting
  "Code on the 4.x API" of Beaver's Crafting no longer lists them.
- What was decided when the body was chosen (the coins) is kept with the crafting; the recipe code is no longer
  rewritten when a search starts.

### Upgrading
- **Delete the recipes you imported before** (Search the Body, Butcher, Skin, Take Trophies, Extract Venom, Draw
  Essence in your world). They are the old version, and a world recipe with the same name replaces the
  compendium's, also for players who can't see it.
- After an update the Gamemaster is told when the world has older copies of the compendium recipes
  and can delete them with one click; asked at every login until "Delete them" or "Keep them" is chosen.

### The loot arrives at once
- Searching and harvesting happen instantly: the check is rolled and everything arrives at once, whatever the
  setting *Time to craft* is. Nothing waits in the Crafting tab any more.
- A search started with 1.x that still waits in the Crafting tab can be finished: the coins come.

## 1.0.2
### The Poisoner's Kit only when you carry one
- Extract Venom offers the Poisoner's Kit as a check only when your character carries one. Without a kit there is no
  choice to make: the check is Nature.
- Before, the kit was offered to everyone and showed "tool not found": it was the 2024 kit, while the tool list of
  Beaver's System Adaptation dnd5e has the 2014 kits. The check now uses the Poisoner's Kit of that list, and a 2014 or
  2024 kit in the inventory both count.
- A kit renamed on your character is offered, but its check fails: the roll looks for the kit by its name.
- **Import the recipes again** (folders **Recipes** of the compendiums Looting and Harvesting): the recipes already in
  your world don't know who crafts and offer Nature only.

## 1.0.1
### No recommended modules
- The module no longer recommends installing another module. That recommendation is gone from the README and the
  module manifest.
- Nothing else changed: trophies still fit monsters by name, wherever the monsters in your world come from.

## 1.0.0
### Search and harvest dead creatures
The first version. Right-click a dead creature next to your token and choose what to do: search the body, butcher,
skin, take trophies, extract venom or draw its essence. Only what fits the creature is offered.

![token-menu.png](media/token-menu.png)

- **Search the Body**: coins by challenge rating, sometimes one of 20 gems or a curio.
- **Harvesting**: five recipes with one try each and a check (Survival, Medicine, Nature, Arcana, Religion or the
  Poisoner's Kit), 79 materials and the trophies of 111 special monsters (dnd5e SRD, Monster Manual 2014, Volo's
  Guide to Monsters, Mordenkainen's Tome of Foes), each with a price and a rarity.
- Dragons give more scales the older they are; adult and ancient dragons may carry a heartstone.
- Each body can be searched once and harvested once per kind, also by players on the Gamemaster's creatures.
- The recipes are in the crafting folder "Loot" and are only started from a token.
- Needs Beaver's Crafting 4.20.0 (recipes started from a token).

![chat-search.png](media/chat-search.png)

See the [README](README.md).
