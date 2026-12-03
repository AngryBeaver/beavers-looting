#!/usr/bin/env node
// Generates the compendium sources (packs-src) from the rules in src/data.js:
//   looting          "Search the Body" (recipe + AnyOf), gems, curios
//   looting-tables   roll tables of gems by value and of curios
//   harvesting       the five harvests (recipes + AnyOfs) and every material and trophy
// Usage: node tools/generate.mjs

import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  HARVESTS, LOOT, GEMS, CURIOS, TABLE_NAMES, allMaterials, rarityOf, BANDS, SIZE_DC,
} from "../src/data.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const NS = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).name;
const SOURCE = { custom: "Beaver's Looting", rules: "2024", book: "", license: "" };
const ANYOF_IMG = "icons/magic/death/grave-tombstone-glow-tan.webp";

const id = (base) => "blt" + createHash("sha1").update(base).digest("hex").slice(0, 13);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** one folder of packs-src per pack, emptied first */
function pack(name) {
  const dir = path.join(ROOT, "packs-src", name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const write = (file, doc) => fs.writeFileSync(path.join(dir, file), JSON.stringify(doc, null, 2) + "\n");
  return {
    write,
    folder(fname, sort, type = "Item", parent = null) {
      const _id = id(`${name}-folder-${fname}`);
      write(`folder-${slug(fname)}.json`, {
        _id, _key: `!folders!${_id}`, name: fname, type, folder: parent, sorting: "a", sort, color: null, description: "", flags: {},
      });
      return _id;
    },
  };
}

/** price in the smallest coin that keeps it whole */
function price(gp) {
  if (gp >= 1 || gp === 0) return { value: gp, denomination: "gp" };
  if (gp >= 0.1) return { value: Math.round(gp * 10), denomination: "sp" };
  return { value: Math.round(gp * 100), denomination: "cp" };
}

/** a dnd5e loot item */
function lootItem({ packName, name, img, folder, sort, value, type, description, rarity, flags = {} }) {
  const _id = id(`${packName}-item-${name}`);
  return {
    _id, _key: `!items!${_id}`, name, type: "loot", img, folder, sort,
    system: {
      description: { value: description, chat: "" },
      identifier: slug(name), source: SOURCE, quantity: 1, weight: { value: 0, units: "lb" },
      price: price(value), rarity: rarity ?? rarityOf(value), identified: true, unidentified: { description: "" },
      container: null, type: { value: type, subtype: "" }, properties: [],
    },
    effects: [], ownership: { default: 0 }, flags,
  };
}

/** an AnyOf of dead creatures next to the crafter */
function anyOf({ packName, name, folder, macro, description }) {
  const _id = id(`${packName}-anyof-${name}`);
  const doc = lootItem({ packName: `${packName}-anyof`, name, img: ANYOF_IMG, folder, sort: 0, value: 0, type: "", description });
  Object.assign(doc, {
    _id, _key: `!items!${_id}`,
    flags: { "beavers-crafting": { subtype: "AnyOf", anyOf: { macro, target: "actors" } } },
  });
  doc.system.rarity = "";
  const uuid = `Compendium.${NS}.${packName}.Item.${_id}`;
  return {
    doc,
    component: {
      id: _id, uuid, img: ANYOF_IMG, name, type: "AnyOf", quantity: 1, itemType: "loot",
      flags: { "beavers-crafting": { anyOfTarget: "actors" } },
    },
  };
}

/** a recipe started from a token: Required is the body, the macro asks this module for the rest */
function recipe({ packName, name, img, folder, kind, body, tests, instruction }) {
  const _id = id(`${packName}-recipe-${name}`);
  const api = `game.modules.get("${NS}").api`;
  const macro = `{
  // ${NS}: what the body gives, and the check, are decided when it is chosen
  async requiredChosen(component, preview) {
    await ${api}.prepare("${kind}", component, recipeData, preview);
  }
  // when it starts, the module replaces this macro with one that marks the body${kind === "loot" ? " and brings the coins" : ""}
}`;
  const data = {
    required: { 1: { body: body.component } },
    input: {},
    output: {},
    macro,
    // the crafting folder: these recipes are started from a token, not from the crafting window
    folder: "Loot",
    instruction,
    activation: ["tokenContext"],
  };
  if (tests) data.beaversTests = tests;
  return {
    _id, _key: `!items!${_id}`, name, type: "loot", img, folder, sort: 0,
    system: {
      description: { value: instruction, chat: "" }, identifier: slug(name), source: SOURCE, quantity: 1,
      weight: { value: 0, units: "lb" }, price: { value: 0, denomination: "gp" }, rarity: "", identified: true,
      unidentified: { description: "" }, container: null, type: { value: "", subtype: "" }, properties: [],
    },
    effects: [], ownership: { default: 0 },
    flags: { "beavers-crafting": { subtype: "Recipe", recipe: data } },
  };
}

const list = (items) => `<ul>\n${items.map((i) => `<li>${i}</li>`).join("\n")}\n</ul>`;
const cap = (s) => s.replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());

/* ---------------- looting ---------------- */
const looting = pack("looting");
const L_RECIPES = looting.folder("Recipes", 100);
const L_GEMS = looting.folder("Gems", 200);
const L_CURIOS = looting.folder("Curios", 300);

const lootBody = anyOf({
  packName: "looting", name: "A dead creature to search", folder: L_RECIPES,
  macro: `return game.modules.get("${NS}")?.api?.canLoot(actor, token) ?? false;`,
  description: `<p>Any dead creature next to you that carries something and was not searched yet:</p>${list([
    "humanoids", "creatures with individual treasure (dnd5e 2024)", "kobolds, goblins, orcs and other folk",
  ])}`,
});
looting.write("anyof-search.json", lootBody.doc);
looting.write("recipe-search.json", recipe({
  packName: "looting", name: LOOT.name, img: LOOT.img, folder: L_RECIPES, kind: "loot", body: lootBody,
  instruction: `<p>Right-click a dead creature next to you: search its pockets and pouches.</p>${list([
    "Each body can be searched once.",
    `Coins by challenge rating: ${BANDS.map((b, i) => `${i ? `${BANDS[i - 1].max + 1}` : "0"}${b.max === Infinity ? "+" : `–${b.max}`}: ${b.coins.formula} ${b.coins.currency}`).join(", ")}.`,
    "Sometimes a gem (the higher the challenge rating, the more often and the more precious) or a curio.",
    "Their own gear stays on the body: take it as you like.",
  ])}`,
}));

const gemTables = {};
let sort = 0;
for (const [value, gems] of Object.entries(GEMS)) {
  gemTables[value] = gems.map(([name, img]) => {
    const doc = lootItem({
      packName: "looting", name, img, folder: L_GEMS, sort: (sort += 100), value: Number(value), type: "gem",
      description: `<p>A ${name.toLowerCase()} worth ${value} gp.</p>`,
    });
    looting.write(`gem-${slug(name)}.json`, doc);
    return doc;
  });
}
const curios = CURIOS.map(([name, img, value, text], i) => {
  const doc = lootItem({
    packName: "looting", name, img, folder: L_CURIOS, sort: i * 100, value, type: "treasure",
    description: `<p>${text}</p>`,
  });
  looting.write(`curio-${slug(name)}.json`, doc);
  return doc;
});
console.log(`looting: 1 recipe, ${Object.values(gemTables).flat().length} gems, ${curios.length} curios`);

/* ---------------- looting-tables ---------------- */
const tables = pack("looting-tables");
function table(name, img, description, docs) {
  const _id = id(`table-${name}`);
  tables.write(`table-${slug(name)}.json`, {
    _id, _key: `!tables!${_id}`, name, img, description, formula: `1d${docs.length}`, replacement: true, displayRoll: true,
    folder: null, sort: 0, ownership: { default: 0 }, flags: {},
    results: docs.map((d, i) => {
      const rid = id(`table-${name}-result-${d.name}`);
      return {
        _id: rid, _key: `!tables.results!${_id}.${rid}`, type: "document", name: d.name, img: d.img, description: "",
        documentUuid: `Compendium.${NS}.looting.Item.${d._id}`, weight: 1, range: [i + 1, i + 1], drawn: false, flags: {},
      };
    }),
  });
}
for (const [value, docs] of Object.entries(gemTables)) {
  table(TABLE_NAMES.gems(value), docs[0].img, `<p>A random gem worth ${value} gp.</p>`, docs);
}
table(TABLE_NAMES.curios, "icons/commodities/treasure/trinket-totem-bone-green.webp", "<p>A random curio.</p>", curios);
console.log(`looting-tables: ${Object.keys(gemTables).length + 1} tables`);

/* ---------------- harvesting ---------------- */
const harvesting = pack("harvesting");
const H_RECIPES = harvesting.folder("Recipes", 100);
const KIND_FOLDERS = {
  butcher: harvesting.folder("Meat", 200),
  skin: harvesting.folder("Hides, Furs and Scales", 300),
  trophy: harvesting.folder("Bones, Horns and Teeth", 400),
  venom: harvesting.folder("Venoms, Glands and Silk", 500),
  essence: harvesting.folder("Essences", 600),
};
const H_TROPHIES = harvesting.folder("Monster Trophies", 700);

const SKILL = { sur: "Survival", med: "Medicine", nat: "Nature", arc: "Arcana", rel: "Religion" };
const sizeDcs = Object.entries(SIZE_DC).map(([s, dc]) => `${{ tiny: "Tiny", sm: "Small", med: "Medium", lg: "Large", huge: "Huge", grg: "Gargantuan" }[s]} ${dc}`).join(", ");
const crDcs = BANDS.map((b, i) => `CR ${i ? BANDS[i - 1].max + 1 : 0}${b.max === Infinity ? "+" : `–${b.max}`}: ${b.dc}`).join(", ");
const CHECK_TEXT = {
  butcher: `${SKILL.sur}, DC by size (${sizeDcs}).`,
  skin: `${SKILL.sur}, DC by size (${sizeDcs}).`,
  trophy: `${SKILL.sur} or ${SKILL.med}, DC by challenge rating (${crDcs}).`,
  venom: `${SKILL.nat} or the Poisoner's Kit, DC by challenge rating + 2.`,
  essence: `${SKILL.arc}; fiends, celestials and undead ${SKILL.rel}; plants, oozes and beasts ${SKILL.nat}. DC by challenge rating (${crDcs}).`,
};
const WHAT = {
  butcher: "Meat: one kind per body, more portions the larger it is.",
  skin: "A hide, fur, feathers or chitin; dragons give scales, the older the more (wyrmlings none).",
  trophy: "Bones, teeth, claws, horns, tusks, and the trophies of special monsters.",
  venom: "Venom, glands, silk or ink: one dose.",
  essence: "What is left of the magic: motes of the elements, ichor, dust, blood; more the higher the challenge rating.",
};

const materials = allMaterials();
for (const [kind, harvest] of Object.entries(HARVESTS)) {
  const body = anyOf({
    packName: "harvesting", name: `A dead creature to ${harvest.name.toLowerCase()}`, folder: H_RECIPES,
    macro: `return game.modules.get("${NS}")?.api?.canHarvest("${kind}", actor, token) ?? false;`,
    description: `<p>Any dead creature next to you that gives something to ${harvest.name.toLowerCase()} and was not yet.</p>`,
  });
  harvesting.write(`anyof-${kind}.json`, body.doc);
  harvesting.write(`recipe-${kind}.json`, recipe({
    packName: "harvesting", name: harvest.name, img: harvest.img, folder: H_RECIPES, kind, body,
    // a placeholder: the real check is set for the body when the crafting starts
    tests: {
      fails: 1, consume: true, failsInARow: false,
      ands: { 1: { hits: 1, ors: { 1: { type: "SkillTest", data: { dc: 10, skill: harvest.skills[0] } } } } },
    },
    instruction: `<p>Right-click a dead creature next to you.</p>${list([
      WHAT[kind],
      `One try per body: ${CHECK_TEXT[kind]} Fail and it is ruined.`,
      "What it gives is shown when the body is chosen; chances (scales, heartstones) are rolled when you start.",
    ])}`,
  }));
}

const byKind = {};
for (const m of materials) {
  (byKind[m.kind] ??= []).push(m);
  const from = m.trophy
    ? `${cap(m.match.names.join(", "))} (CR ${m.cr}${m.legendary ? ", legendary" : ""})`
    : [...(m.match.types ?? []).map((t) => `${t}s`), ...(m.match.names ?? [])].join(", ");
  harvesting.write(`${m.trophy ? "trophy" : "material"}-${slug(m.name)}.json`, lootItem({
    packName: "harvesting", name: m.name, img: m.img, folder: m.trophy ? H_TROPHIES : KIND_FOLDERS[m.kind],
    sort: 0, value: m.value, type: "material",
    description: `<p>${m.use}</p><p><em>${HARVESTS[m.kind].name}: ${from}.</em></p>`,
    flags: { [NS]: { kind: m.kind, ...(m.trophy ? { trophy: true } : {}) } },
  }));
}
console.log(`harvesting: ${Object.keys(HARVESTS).length} recipes, ${materials.length} materials (${materials.filter((m) => m.trophy).length} trophies): ${Object.entries(byKind).map(([k, l]) => `${k} ${l.length}`).join(", ")}`);
