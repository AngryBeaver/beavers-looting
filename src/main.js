// Beaver's Looting (dnd5e): search dead creatures and harvest them, with recipes of Beaver's Crafting.
// The recipes of the compendiums are started from a token (right-click a dead creature). They are thin: their AnyOf
// asks this module whether a body fits, their macro asks it what the body gives (src/data.js).
// - each kind (search, butcher, skin, …) can be done once per body: a flag on the body's token (not its actor: on an
//   unlinked token that would reset the token's changes, e.g. its hit points, Foundry 14); players can't change the
//   GM's tokens, so the GM's client sets it (socket)
// - search: coins (rolled by challenge rating) go straight to the purse, gems and curios are rolled from tables
// - harvest: the skill check and the results are set when the crafting starts
// The Scripts and AnyOfs of the compendiums call game.modules.get("beavers-looting").api.

import { HARVESTS, TABLE_NAMES, bandOf, SIZE_DC, SIZE_QTY } from "./data.js";
import { isLootable, materialsFor, dragonAge, canGive, normalize } from "./rules.js";

const MODULE = "beavers-looting";
const SOCKET = `module.${MODULE}`;
const DONE_FLAG = "done"; // { loot: "<name of who did it>", butcher: … }
const POISONERS_KIT = "Compendium.dnd5e.equipment24.Item.phbtulPoisonersK";
const PACKS = { loot: `${MODULE}.looting`, tables: `${MODULE}.looting-tables`, harvest: `${MODULE}.harvesting` };

const i18n = (key, data) => (data ? game.i18n.format(`beaversLooting.${key}`, data) : game.i18n.localize(`beaversLooting.${key}`));

/* ---------------------------------------------------------------- */
/*  The body                                                          */
/* ---------------------------------------------------------------- */

/** the words a body is known by: the actor's name, the token's name and the name of the actor it was made from */
function namesOf(actor, token) {
  const document = token?.document ?? token ?? actor?.token;
  const base = document?.actorId ? game.actors.get(document.actorId)?.name : undefined;
  return [actor?.name, document?.name, base].filter(Boolean).map(normalize).join(" | ");
}

/** what the rules look at */
function describe(actor, token) {
  const details = actor?.system?.details ?? {};
  return {
    names: namesOf(actor, token),
    type: (details.type?.value ?? "").toLowerCase(),
    size: actor?.system?.traits?.size ?? "med",
    cr: Number(details.cr) || 0,
    treasure: [...(details.treasure?.value ?? [])],
  };
}

function isDead(actor) {
  if (!actor) return false;
  if (actor.statuses?.has?.("dead")) return true;
  const hp = actor.system?.attributes?.hp;
  return hp?.max > 0 && (hp.value ?? 0) <= 0;
}

/** the token document of a body: a placeable, a document, or the token of a synthetic actor */
const tokenOf = (actor, token) => token?.document ?? token ?? actor?.token ?? actor?.getActiveTokens?.(false, true)?.[0];
const doneBy = (actor, token, kind) => tokenOf(actor, token)?.getFlag?.(MODULE, DONE_FLAG)?.[kind];

/* ---------------------------------------------------------------- */
/*  What a body gives                                                 */
/* ---------------------------------------------------------------- */

async function roll(formula) {
  const r = await new Roll(String(formula)).evaluate();
  return Math.max(0, Math.floor(r.total));
}
const chance = (p) => Math.random() < p;

/**
 * how many of a material the body gives; preview: no dice, what it gives at least (0: maybe)
 * qty: number, "size", "cr" or "dragon"; chance: 0..1 or "heartstone"
 */
async function quantityOf(material, info, preview) {
  let p = material.chance ?? 1;
  if (p === "heartstone") p = dragonAge(info).heartstone;
  if (material.qty === "dragon") {
    const scales = dragonAge(info).scales;
    if (!scales) return 0;
    if (preview) return scales.chance >= 1 ? 1 : 0;
    return chance(scales.chance) ? roll(scales.formula) : 0;
  }
  if (preview ? p < 1 : !chance(p)) return 0;
  if (material.qty === "size") return SIZE_QTY[info.size] ?? 1;
  if (material.qty === "cr") return 1 + Math.floor(info.cr / 5);
  return Number(material.qty) || 1;
}

/* ---------------------------------------------------------------- */
/*  AnyOf: which bodies fit a recipe                                  */
/* ---------------------------------------------------------------- */

/** "Search the Body": a dead creature that carries something, not searched yet */
function canLoot(actor, token) {
  if (!isDead(actor) || doneBy(actor, token, "loot")) return false;
  return isLootable(describe(actor, token));
}

/** a harvest: a dead creature that gives something of this kind, not harvested this way yet */
function canHarvest(kind, actor, token) {
  if (!isDead(actor) || doneBy(actor, token, kind)) return false;
  return canGive(kind, describe(actor, token));
}

/* ---------------------------------------------------------------- */
/*  Recipe macro: requiredChosen → prepare, start → begin             */
/* ---------------------------------------------------------------- */

const indexes = {};
async function indexOf(packId) {
  indexes[packId] ??= game.packs.get(packId)?.getIndex({ fields: ["img", "type"] });
  return (await indexes[packId]) ?? [];
}

/** a result line for the recipe: an item or a roll table of our compendiums, by name */
async function resultOf(packId, name, quantity, type = "Item") {
  const entry = (await indexOf(packId)).find((e) => e.name === name);
  if (!entry) throw new Error(i18n("missing", { name, pack: packId }));
  const uuid = entry.uuid ?? `Compendium.${packId}.${type}.${entry._id}`;
  return beaversSystemInterface.componentCreate({
    id: entry._id, uuid, name: entry.name, img: entry.img, type, quantity, itemType: entry.type ?? "loot",
  });
}

/** every result its own line (lines are "and", entries of a line "or") */
function setResults(recipeData, components) {
  recipeData.output = Object.fromEntries(components.map((c, i) => [String(i + 1), { [`r${i + 1}`]: c }]));
}

/** the body chosen in Required: the token's actor (unlinked tokens: the token's own actor) */
async function bodyOf(component) {
  if (component?.type !== "Actor" || !component.uuid) return undefined;
  const actor = await fromUuid(component.uuid);
  return actor ? { actor, token: tokenOf(actor) } : undefined;
}

/** the check of a harvest: its skills (and the Poisoner's Kit), its DC by size or challenge rating */
function checkFor(kind, info) {
  const harvest = HARVESTS[kind];
  const band = bandOf(info.cr);
  const dc = harvest.check === "size" ? SIZE_DC[info.size] ?? 10 : harvest.check === "venom" ? band.dc + 2 : band.dc;
  let skills = harvest.skills;
  if (kind === "essence") {
    // what the essence is: holy and unholy (Religion), living nature (Nature), magic (Arcana)
    skills = ["fiend", "celestial", "undead"].includes(info.type) ? ["rel"]
      : ["plant", "ooze", "beast"].includes(info.type) ? ["nat"] : ["arc"];
  }
  const ors = skills.map((skill) => ({ type: "SkillTest", data: { dc, skill } }));
  if (harvest.tool) ors.push({ type: "ToolTest", data: { dc, tool: POISONERS_KIT } });
  return {
    fails: 1, consume: true, failsInARow: false,
    ands: { 1: { hits: 1, ors: Object.fromEntries(ors.map((o, i) => [String(i + 1), o])) } },
  };
}

/**
 * The macro of a started crafting: what was decided when the body was chosen travels in it. Crafting keeps only its
 * own fields of a recipe when it waits for the player (setting "Time to craft: by interaction"), the macro is one.
 */
function startedMacro(kind, chosen) {
  const api = `game.modules.get("${MODULE}").api`;
  const data = JSON.stringify(chosen);
  return `{
  // ${MODULE}: decided when the body was chosen
  async start() {
    await ${api}.begin("${kind}", ${data}, actor);
  },
  async finish(success) {
    await ${api}.finish("${kind}", ${data}, actor, success);
  }
}`;
}

/**
 * macro "requiredChosen": the body is known. Sets the results (and for a harvest the check).
 * preview (crafting window): what it gives for sure, no dice; when it starts: rolled, and the macro of the crafting
 * becomes startedMacro.
 */
async function prepare(kind, component, recipeData, preview) {
  const body = await bodyOf(component);
  if (!body) return;
  const info = describe(body.actor, body.token);
  const results = [];
  const chosen = { body: body.token?.uuid, name: body.token?.name ?? body.actor.name };
  if (kind === "loot") {
    if (!preview) {
      const band = bandOf(info.cr);
      chosen.coins = { amount: await roll(band.coins.formula), currency: band.coins.currency };
      if (chance(band.gem.chance)) results.push(await resultOf(PACKS.tables, TABLE_NAMES.gems(band.gem.table), 1, "RollTable"));
      if (chance(band.curio)) results.push(await resultOf(PACKS.tables, TABLE_NAMES.curios, 1, "RollTable"));
    }
  } else {
    for (const material of materialsFor(kind, info)) {
      const quantity = await quantityOf(material, info, preview);
      if (quantity > 0) results.push(await resultOf(PACKS.harvest, material.name, quantity));
    }
    recipeData.beaversTests = checkFor(kind, info);
  }
  setResults(recipeData, results);
  if (!preview && chosen.body) recipeData.macro = startedMacro(kind, chosen);
}

/** macro "start": the crafting has started, the body is marked (one try) */
async function begin(kind, chosen, crafter) {
  if (chosen?.body) await markDone(chosen.body, kind, crafter?.name ?? game.user.name);
}

/** macro "finish": a search that succeeded brings the coins, with the other results */
async function finish(kind, chosen, crafter, success) {
  if (kind !== "loot" || !success || !chosen?.coins) return;
  const { amount, currency } = chosen.coins;
  if (amount > 0) await beaversSystemInterface.actorCurrenciesAdd(crafter, { [currency]: amount }, false);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: crafter }),
    content: `<p>${i18n(amount > 0 ? "coins.found" : "coins.none", {
      actor: foundry.utils.escapeHTML(crafter.name), body: foundry.utils.escapeHTML(chosen.name), amount, currency,
    })}</p>`,
  });
}

/* ---------------------------------------------------------------- */
/*  Marking a body: by the GM's client when the user may not          */
/* ---------------------------------------------------------------- */

async function setDone(uuid, kind, by) {
  const token = await fromUuid(uuid);
  if (!token) return;
  await token.setFlag(MODULE, DONE_FLAG, { ...(token.getFlag(MODULE, DONE_FLAG) ?? {}), [kind]: by });
}

/** uuid: of the body's token document */
async function markDone(uuid, kind, by) {
  const token = await fromUuid(uuid);
  if (token?.isOwner) return setDone(uuid, kind, by);
  if (!game.users.activeGM) {
    ui.notifications.warn(i18n("noGM"));
    return;
  }
  game.socket.emit(SOCKET, { action: "done", uuid, kind, by });
}

/** a GM can reset a body (token, its document or its actor): searched and harvested again */
async function reset(body) {
  const token = tokenOf(body?.documentName === "Actor" ? body : undefined, body?.documentName === "Actor" ? undefined : body);
  if (token?.getFlag(MODULE, DONE_FLAG)) await token.unsetFlag(MODULE, DONE_FLAG);
}

Hooks.once("ready", () => {
  game.socket.on(SOCKET, (data) => {
    if (data?.action !== "done" || !game.users.activeGM?.isSelf) return;
    setDone(data.uuid, data.kind, data.by).catch((e) => console.error("Beaver's Looting |", e));
  });
});

Hooks.once("init", () => {
  game.modules.get(MODULE).api = { canLoot, canHarvest, prepare, begin, finish, reset, describe, materialsFor, isLootable, isDead };
});
