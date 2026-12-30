// Beaver's Looting (dnd5e): search dead creatures and harvest them, with recipes of Beaver's Crafting.
// The recipes of the compendiums are started from a token (right-click a dead creature). They are thin: their AnyOf
// asks this module whether a body fits, their code (crafting 5.0 ctx) asks it what the body gives (src/data.ts, src/rules.ts).
// - each kind (search, butcher, skin, …) can be done once per body: a flag on the body's token (not its actor: on an
//   unlinked token that would reset the token's changes, e.g. its hit points, Foundry 14); players can't change the
//   GM's tokens, so the GM's client sets it (socket)
// - search: coins (rolled by challenge rating) come with the other results, gems and curios are rolled from tables
// - harvest: the skill check and the results are set when the crafting starts
// - the loot of a body (coins, and what other modules add: gear, essences) is rolled once, by the first search or
//   harvest that takes from it, and kept on the body's token; search gives its coins and items, Draw Essence its
//   essences. Other modules join in by two hooks (README "For module developers"):
//     Hooks.on("beavers-looting.loot", (body, loot, waitFor) => …)    fill a body's loot when it is rolled
//     Hooks.on("beavers-looting.offer", (kind, body, answer) => …)    answer.offer = true: offer the search or a harvest
// - the Gamemaster decides on the NPC sheet (src/sheet.ts): Search the Body always or never, items a search finds, a reset
// The AnyOfs and the recipe code of the compendiums call game.modules.get("beavers-looting").api.

import { HARVESTS, TABLE_NAMES, bandOf, luck, purseOf, rarityOf, trophyValue, worthOf, SIZE_DC, SIZE_QTY } from "./data.ts";
import type { HarvestKind, Info, Kind, Material } from "./data.ts";
import { isLootable, materialsFor, dragonAge, canGive, normalize, speaksOf } from "./rules.ts";
import { fixedItems, lootEntryOf, registerSheet, searchPin } from "./sheet.ts";

const MODULE = "beavers-looting";
const SOCKET = `module.${MODULE}`;
/** flag on the body's token: { loot: "<name of who did it>", butcher: … } */
const DONE_FLAG = "done";
/** flag on the body's token: its loot, rolled once (Loot) */
const LOOT_FLAG = "loot";
const PACKS = { loot: `${MODULE}.looting`, tables: `${MODULE}.looting-tables`, harvest: `${MODULE}.harvesting` };

// Foundry's documents (actors, tokens) of the versions this module runs on (13, 14) are newer than the types:
// "game as any", read when it is used (the module is loaded before Foundry creates game)

/** what was decided when the body was chosen; kept in ctx.data of the crafting */
interface Chosen {
  /** uuid of the body's token document */
  body?: string;
  name: string;
  coins?: { amount: number; currency: string };
  /** item data (no reference) of other modules' loot: created when it succeeds */
  items?: any[];
}

/**
 * the loot of a body, rolled once and kept on its token. worth: what the body is worth in gp (by its challenge rating
 * and luck); carries: it carries coins (a humanoid: yes, a wolf: no). Modules may take from the worth and add items
 * (given by the search) and essences (given by Draw Essence) in the hook "beavers-looting.loot"; what is left of the
 * worth becomes the coins, in mixed coins (a body that carries none: none).
 */
export interface Loot {
  worth: number;
  /** the coins the search gives: { pp: 3, gp: 14, sp: 6 } */
  coins: Record<string, number>;
  carries: boolean;
  /** the token it was rolled for: a copy of the token rolls its own */
  token?: string;
  /** a reference { uuid, name, img, qty, flags?, component? } (a result of the crafting, shown on its card; component: a
   *  BSI component, the item is created from its jsonData) or item data (created after, a chat message of its own) */
  items: any[];
  essences: any[];
}

interface Body {
  actor: any;
  token: any;
}

interface SerializedCheck {
  type: "SkillTest" | "ToolTest";
  data: { dc: number; skill?: string; tool?: string };
}

const i18n = (key: string, data?: Record<string, unknown>): string =>
  data ? (game as any).i18n.format(`beaversLooting.${key}`, data) : (game as any).i18n.localize(`beaversLooting.${key}`);

/* ---------------------------------------------------------------- */
/*  The body                                                          */
/* ---------------------------------------------------------------- */

/** the token document of a body: a placeable, a document, or the token of a synthetic actor */
function tokenOf(actor?: any, token?: any): any {
  return token?.document ?? token ?? actor?.token ?? actor?.getActiveTokens?.(false, true)?.[0];
}

/** the words a body is known by: the actor's name, the token's name and the name of the actor it was made from */
function namesOf(actor: any, token?: any): string {
  const document = tokenOf(actor, token);
  const base = document?.actorId ? (game as any).actors.get(document.actorId)?.name : undefined;
  return [actor?.name, document?.name, base].filter(Boolean).map(normalize).join(" | ");
}

/** what the rules look at */
function describe(actor: any, token?: any): Info {
  const details = actor?.system?.details ?? {};
  return {
    names: namesOf(actor, token),
    type: (details.type?.value ?? "").toLowerCase(),
    size: actor?.system?.traits?.size ?? "med",
    cr: Number(details.cr) || 0,
    treasure: [...(details.treasure?.value ?? [])],
    int: Number(actor?.system?.abilities?.int?.value) || undefined,
    speaks: speaksOf(actor?.system?.traits?.languages),
  };
}

function isDead(actor: any): boolean {
  if (!actor) return false;
  if (actor.statuses?.has?.("dead")) return true;
  const hp = actor.system?.attributes?.hp;
  return hp?.max > 0 && (hp.value ?? 0) <= 0;
}

const doneBy = (actor: any, token: any, kind: Kind): string | undefined =>
  tokenOf(actor, token)?.getFlag?.(MODULE, DONE_FLAG)?.[kind];

/* ---------------------------------------------------------------- */
/*  What a body gives                                                 */
/* ---------------------------------------------------------------- */

async function roll(formula: string): Promise<number> {
  // Foundry 13+: evaluate() is async (the types are older)
  const r = await (new Roll(String(formula)) as any).evaluate();
  return Math.max(0, Math.floor(r.total ?? 0));
}
const chance = (p: number): boolean => Math.random() < p;

/** how many of a material the body gives; preview: no dice, what it gives at least (0: maybe) */
async function quantityOf(material: Material, info: Info, preview: boolean): Promise<number> {
  const p = material.chance === "heartstone" ? dragonAge(info).heartstone : material.chance ?? 1;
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

/**
 * what the crafting window shows before the harvest: what it can give, at least (dice: their least, "2d6" → 2) and
 * whether it is only a chance ("maybe")
 */
function previewOf(material: Material, info: Info): { qty: number; maybe: boolean } {
  const p = material.chance === "heartstone" ? dragonAge(info).heartstone : material.chance ?? 1;
  if (material.qty === "dragon") {
    const scales = dragonAge(info).scales;
    if (!scales) return { qty: 0, maybe: false };
    return { qty: Number(/^(d+)d/.exec(String(scales.formula))?.[1]) || 1, maybe: scales.chance < 1 };
  }
  if (p <= 0) return { qty: 0, maybe: false };
  const qty = material.qty === "size" ? SIZE_QTY[info.size] ?? 1 : material.qty === "cr" ? 1 + Math.floor(info.cr / 5) : Number(material.qty) || 1;
  return { qty, maybe: p < 1 };
}

/* ---------------------------------------------------------------- */
/*  AnyOf: which bodies fit a recipe                                  */
/* ---------------------------------------------------------------- */

/** "Search the Body": a dead creature that carries something, not searched yet */
function canLoot(actor: any, token?: any): boolean {
  if (!isDead(actor) || doneBy(actor, token, "loot")) return false;
  return searchable(actor, token);
}

/**
 * can a body of this creature be searched (dead or alive, searched or not): the Gamemaster's pin (always, never) decides
 * above all; items dropped on its sheet are found; else what it carries (coins, and what other modules offer: gear)
 */
function searchable(actor: any, token?: any): boolean {
  const pin = searchPin(actor);
  if (pin) return pin === "always";
  if (fixedItems(actor, token?.document ?? token ?? actor?.token).length) return true;
  const info = describe(actor, token);
  return rollsLoot(actor, token);
}

/** does a search of this body find anything rolled (coins, gear), besides the items dropped on its sheet */
function rollsLoot(actor: any, token?: any): boolean {
  const pin = searchPin(actor);
  if (pin) return pin === "always";
  const info = describe(actor, token);
  return isLootable(info) || offeredByOthers("loot", actor, token, info);
}

/** can a body of this creature be harvested this way (dead or alive, harvested or not) */
function canGiveAny(kind: HarvestKind, actor: any, token?: any): boolean {
  const info = describe(actor, token);
  return canGive(kind, info) || offeredByOthers(kind, actor, token, info);
}

/** another module offers it (hook "beavers-looting.offer"), e.g. gear on a troll, essences of a wolf */
function offeredByOthers(kind: Kind, actor: any, token: any, info: Info): boolean {
  const answer = { offer: false };
  try {
    Hooks.callAll(`${MODULE}.offer`, kind, { actor, token: tokenOf(actor, token), info }, answer);
  } catch (e) {
    console.error("Beaver's Looting | hook offer", e);
  }
  return answer.offer === true;
}

/** a harvest: a dead creature that gives something of this kind, not harvested this way yet */
function canHarvest(kind: HarvestKind, actor: any, token?: any): boolean {
  if (!isDead(actor) || doneBy(actor, token, kind)) return false;
  const info = describe(actor, token);
  return canGive(kind, info) || offeredByOthers(kind, actor, token, info);
}

/* ---------------------------------------------------------------- */
/*  Recipe code (crafting 5.0 ctx): chosen → prepare, start, finish   */
/* ---------------------------------------------------------------- */

const indexes: Record<string, Promise<any[]>> = {};
async function indexOf(packId: string): Promise<any[]> {
  indexes[packId] ??= (game as any).packs.get(packId)?.getIndex({ fields: ["img", "type"] }).then((index) => [...index]) ?? Promise.resolve([]);
  return indexes[packId];
}

/** what a body gives is rolled when the search starts: the window shows a "?" (a result only of the preview) */
function addUnknown(ctx: any) {
  ctx.results.add({ kind: "item", ref: "", name: "?", img: "icons/magic/symbols/question-stone-yellow.webp", qty: 1 });
}

/** does another module add to a body's loot (hook "beavers-looting.loot")? */
const othersAddLoot = (): boolean => !!(Hooks as any).events?.[`${MODULE}.loot`]?.length;

/**
 * the items of a body's loot as results: a reference ({ uuid, name, img, qty, flags }) is a result of the crafting;
 * item data (no uuid) is created when it succeeds (finish). How many there are.
 */
function addLoot(ctx: any, entries: any[], chosen: Chosen): number {
  for (const e of entries) {
    // a BSI component (an item dropped on the sheet): the result is created from it (its jsonData), with the flags
    if (e?.component) {
      const data: any = { component: { ...e.component, quantity: Number(e.qty) || 1 } };
      if (e.flags) data.flags = e.flags;
      ctx.results.add({ kind: "item", ref: e.component.uuid || e.uuid || "", name: e.name, img: e.img, qty: Number(e.qty) || 1, data });
    } else if (e?.uuid) ctx.results.add({ kind: "item", ref: e.uuid, name: e.name, img: e.img, qty: Number(e.qty) || 1, ...(e.flags ? { data: { flags: e.flags } } : {}) });
    else if (e) (chosen.items ??= []).push(e);
  }
  return entries.filter(Boolean).length;
}

/** a result: an item or a roll table of our compendiums, by name; added to the crafting (1) */
async function addResult(ctx: any, packId: string, name: string, qty: number, type: "Item" | "RollTable" = "Item", label?: string, flags?: any): Promise<number> {
  const entry = (await indexOf(packId)).find((e) => e.name === name);
  if (!entry) throw new Error(i18n("missing", { name, pack: packId }));
  const ref = entry.uuid ?? `Compendium.${packId}.${type}.${entry._id}`;
  ctx.results.add({ kind: type === "RollTable" ? "table" : "item", ref, name: label ?? entry.name, img: entry.img, qty, ...(flags ? { data: { flags } } : {}) });
  return 1;
}

const IMBUED_GEAR = "beavers-imbued-gear";

/** a legendary creature: legendary actions or resistance (its trophy is worth twice as much) */
function isLegendary(actor: any): boolean {
  const r = actor?.system?.resources ?? {};
  return (Number(r.legact?.max) || 0) > 0 || (Number(r.legres?.max) || 0) > 0;
}

/** 2.4.0: where a trophy came from (flags.beavers-looting.from): the creature, its CR, legendary; its price follows them */
export interface From {
  name: string;
  cr: number;
  legendary: boolean;
  /** gp: trophyValue of the body */
  price: number;
}

/**
 * 2.4.0: the flags of a trophy taken from a body: where it came from (its price, the line "Taken from …"), and what
 * Beaver's Imbued Gear rolls it by (is it magical): the CR and whether the creature was met alone (Imbued Gear's isSolo:
 * legendary, a lair, the only one of its kind in the fight; only with Imbued Gear active)
 */
function trophyFlags(body: Body, info: Info): any {
  const legendary = isLegendary(body.actor);
  const from: From = { name: body.actor?.name ?? "", cr: info.cr, legendary, price: trophyValue(info.cr, legendary) };
  const flags: any = { [MODULE]: { from } };
  const imbued = (game as any).modules.get(IMBUED_GEAR);
  if (imbued?.active) {
    const isSolo = imbued.api?.isSolo;
    flags[IMBUED_GEAR] = { cr: info.cr, ...(typeof isSolo === "function" ? { solo: !!isSolo(body.actor, body.token) } : {}) };
  }
  return flags;
}

const crText = (cr: number): string => (cr === 0.125 ? "1/8" : cr === 0.25 ? "1/4" : cr === 0.5 ? "1/2" : String(cr));
const FROM_P = `${MODULE}-from`;

/**
 * preCreateItem: a trophy taken from a body gets its price (by the body) and the line "Taken from …". Beaver's Imbued
 * Gear may have priced it already (a magical trophy costs its power on top; it reads the price from the same flag):
 * then only the line.
 */
function trophyOnCreate(item: any) {
  const from: From | undefined = item.flags?.[MODULE]?.from;
  if (!from?.name && from?.price === undefined) return;
  const update: Record<string, unknown> = {};
  const description = String(item.system?.description?.value ?? "");
  if (from.name && !description.includes(FROM_P)) {
    const escape = (s: string): string => (foundry.utils as any).escapeHTML(s);
    update["system.description.value"] = `${description}<p class="${FROM_P}"><em>${i18n("from", { name: escape(from.name), cr: crText(from.cr) })}</em></p>`;
  }
  if (item.flags?.[IMBUED_GEAR]?.plainPrice === undefined && Number.isFinite(from.price)) {
    update["system.price.value"] = from.price;
    update["system.price.denomination"] = "gp";
    update["system.rarity"] = rarityOf(from.price);
  }
  if (Object.keys(update).length) item.updateSource(update);
}

/** a trophy that knows where it came from is never stacked onto another (its price, its magic are its own) */
function registerNoStacking() {
  const bsi = (globalThis as any).beaversSystemInterface;
  if (!bsi?.addExtension) return;
  const taken = (c: any) => !!c?.flags?.[MODULE]?.from;
  bsi.addExtension(MODULE, {
    componentAddFlags: ["from"],
    componentIsSame: (a: any, b: any, same: boolean) => same && !taken(a) && !taken(b),
  });
}

/** what a body is worth in gp: its challenge rating (worthOf) times its luck */
const rollWorth = (info: Info): number => worthOf(info.cr) * luck();

/** loot kept by a development build of 2.1.0: coins { amount, currency }, no worth */
function upgraded(kept: any): Loot {
  const loot = (foundry.utils as any).deepClone(kept);
  if (loot.coins && typeof loot.coins.currency === "string") loot.coins = loot.coins.amount > 0 ? { [loot.coins.currency]: loot.coins.amount } : {};
  loot.coins ??= {};
  return loot;
}

/** the loot of a body: kept on its token, else rolled now (other modules fill it in the hook) and kept */
async function lootOf(body: Body): Promise<Loot> {
  const token = tokenOf(body.actor, body.token);
  // kept for this token; a copy of a token (pasted, duplicated) carries the flag but rolls its own
  const kept = token?.getFlag?.(MODULE, LOOT_FLAG);
  if (kept && (!kept.token || kept.token === token?.id)) return upgraded(kept);
  const info = describe(body.actor, body.token);
  // the Gamemaster's pin "always": it carries coins; the items dropped on its sheet are found (a copy each)
  const carries = searchPin(body.actor) === "always" || isLootable(info);
  const fixed = fixedItems(body.actor, token).map((d) => lootEntryOf(d));
  const loot: Loot = { worth: rollWorth(info), coins: {}, carries, items: fixed, essences: [] };
  const waits: Promise<unknown>[] = [];
  try {
    Hooks.callAll(`${MODULE}.loot`, { actor: body.actor, token, info }, loot, (p: unknown) => { waits.push(Promise.resolve(p)); });
    await Promise.all(waits);
  } catch (e) {
    console.error("Beaver's Looting | hook loot", e);
  }
  loot.coins = loot.carries ? purseOf(loot.worth) : {};
  if (token?.uuid) await setOnBody(token.uuid, { [LOOT_FLAG]: { ...loot, token: token.id } });
  return loot;
}

/**
 * the body chosen in Required: the token's actor (unlinked tokens: the token's own actor) and its token. Crafting 5.5.0
 * names the token of the choice: found without a canvas (Beaver's Mobile Pawn: a mobile), of a linked actor the right one
 */
async function bodyOf(ingredient: any): Promise<Body | undefined> {
  if (ingredient?.kind !== "actor" || !ingredient.ref) return undefined;
  const actor: any = await fromUuid(ingredient.ref);
  if (!actor) return undefined;
  const tokenUuid = ingredient.data?.component?.flags?.["beavers-crafting"]?.token;
  const token: any = tokenUuid ? await fromUuid(tokenUuid).catch(() => undefined) : undefined;
  return { actor, token: token ?? tokenOf(actor) };
}

/**
 * The Poisoner's Kit as a choice of the check: the kit of bsa-dnd5e's tool list (settings, 2014 or 2024 items), and
 * only when the crafter carries one, otherwise the choice can't be rolled.
 */
function poisonersKitOf(crafter: any): string | undefined {
  const choices: Record<string, { text: string }> = (beaversSystemInterface as any).testClasses?.ToolTest?._choices ?? {};
  const [uuid, kit] = Object.entries(choices).find(([, c]) => normalize(c.text).startsWith("poisoner")) ?? [];
  if (!uuid || !kit || !crafter?.items) return undefined;
  const carries = crafter.items.some((item: any) => item.type === "tool"
    && (item.system?.type?.baseItem === "pois" || normalize(item.name) === normalize(kit.text)));
  return carries ? uuid : undefined;
}

/** the check of a harvest: its skills (and the Poisoner's Kit when the crafter has it), its DC by size or challenge rating */
function checkFor(kind: HarvestKind, info: Info, crafter: any) {
  const harvest = HARVESTS[kind];
  const band = bandOf(info.cr);
  const dc = harvest.check === "size" ? SIZE_DC[info.size] ?? 10 : harvest.check === "venom" ? band.dc + 2 : band.dc;
  let skills = harvest.skills;
  if (kind === "essence") {
    // what the essence is: holy and unholy (Religion), living nature (Nature), magic (Arcana)
    skills = ["fiend", "celestial", "undead"].includes(info.type) ? ["rel"]
      : ["plant", "ooze", "beast"].includes(info.type) ? ["nat"] : ["arc"];
  }
  const options: SerializedCheck[] = skills.map((skill) => ({ type: "SkillTest", data: { dc, skill } }));
  const kit = harvest.tool ? poisonersKitOf(crafter) : undefined;
  if (kit) options.push({ type: "ToolTest", data: { dc, tool: kit } });
  return { steps: [{ hits: 1, options }], fails: 1, failsInARow: false };
}

/**
 * code "chosen", for the body in Required: sets the results (and for a harvest the check).
 * preview (crafting window): what it gives for sure, no dice; when it starts: rolled. What was decided is kept in
 * ctx.data for start and finish.
 */
async function prepare(kind: Kind, ctx: any, ingredient: any, preview: boolean): Promise<void> {
  const body = await bodyOf(ingredient);
  if (!body) return;
  const info = describe(body.actor, body.token);
  const chosen: Chosen = { body: body.token?.uuid, name: body.token?.name ?? body.actor.name };
  if (kind === "loot") {
    if (preview) {
      // the items the Gamemaster dropped on its sheet are known: shown as they are; what is rolled is a "?", only
      // when there is something to roll (a wolf with a dropped sword: the sword only)
      addLoot(ctx, fixedItems(body.actor, body.token).map((d) => lootEntryOf(d)), { name: chosen.name });
      if (rollsLoot(body.actor, body.token)) addUnknown(ctx);
    }
    else {
      // all of it is a result of the crafting: its chat card and the crafting stored on the actor show it
      const band = bandOf(info.cr);
      const loot = await lootOf(body);
      let found = 0;
      for (const [currency, amount] of Object.entries(loot.coins ?? {})) {
        if (!(amount > 0)) continue;
        ctx.results.money(currency, amount);
        found++;
      }
      found += addLoot(ctx, loot.items, chosen);
      if (loot.carries && chance(band.gem.chance)) found += await addResult(ctx, PACKS.tables, TABLE_NAMES.gems(band.gem.table), 1, "RollTable");
      if (loot.carries && chance(band.curio)) found += await addResult(ctx, PACKS.tables, TABLE_NAMES.curios, 1, "RollTable");
      if (!found) ctx.note(i18n("nothing"));
    }
  } else {
    for (const material of materialsFor(kind, info)) {
      if (preview) {
        // all it can give; a chance is marked "(maybe)"
        const p = previewOf(material, info);
        if (p.qty > 0) await addResult(ctx, PACKS.harvest, material.name, p.qty, "Item", p.maybe ? i18n("maybe", { name: material.name }) : undefined);
        continue;
      }
      const quantity = await quantityOf(material, info, false);
      if (quantity > 0) await addResult(ctx, PACKS.harvest, material.name, quantity, "Item", undefined, material.trophy ? trophyFlags(body, info) : undefined);
    }
    // what other modules add to the body's loot (Imbued Gear: essences)
    if (kind === "essence") {
      if (!preview) addLoot(ctx, (await lootOf(body)).essences, chosen);
      else if (othersAddLoot()) addUnknown(ctx);
    }
    // the world setting "Harvest with a check" (opt-in): without it a harvest simply succeeds, nothing is rolled
    ctx.checks = (game as any).settings.get(MODULE, "checks") ? checkFor(kind, info, ctx.actor) : undefined;
  }
  ctx.data[MODULE] = chosen;
}

/** code "start": the crafting has started, the body is marked (one try) */
async function begin(kind: Kind, ctx: any): Promise<void> {
  const chosen: Chosen | undefined = ctx.data?.[MODULE];
  if (chosen?.body) await markDone(chosen.body, kind, ctx.actor?.name ?? (game as any).user.name);
}

/**
 * code "finish": a search that succeeded brings the coins, with the other results.
 * A search stored by looting 1.0 (time to craft "by interaction") calls finish(kind, chosen, actor, success).
 */
async function finish(kind: Kind, ctx: any, success: any, storedSuccess?: boolean): Promise<void> {
  if (ctx?.data) return give(kind, ctx.data[MODULE], ctx.actor, success, receiverOf(ctx));
  return give(kind, ctx, success, !!storedSuccess);
}

/**
 * who gets what a search or harvest gives outside the crafting's results (item data of other modules): where the
 * recipe sends its results ("Results go to: The shared inventory", Beaver's Crafting 5.7.0), else the looter
 */
function receiverOf(ctx: any): any {
  return (ctx.recipe?.resultsTo === "shared" && ctx.sharedActor) || ctx.actor;
}

/**
 * a search or a harvest that succeeded: item data of other modules' loot (references are results of the crafting);
 * a search stored by looting 1.x: its coins. receiver: who gets them (the shared inventory or the crafter)
 */
async function give(kind: Kind, chosen: Chosen | undefined, crafter: any, success: boolean, receiver: any = crafter): Promise<void> {
  if (!success || !chosen) return;
  const escape = (s: string): string => (foundry.utils as any).escapeHTML(s);
  const lines: string[] = [];
  if (kind === "loot" && chosen.coins) {
    const { amount, currency } = chosen.coins;
    if (amount > 0) await beaversSystemInterface.actorCurrenciesAdd(receiver, { [currency]: amount }, false);
    lines.push(i18n(amount > 0 ? "coins.found" : "coins.none", { actor: escape(crafter.name), body: escape(chosen.name), amount, currency }));
  }
  const items = (chosen.items ?? []).filter(Boolean);
  if (items.length) {
    const made = await receiver.createEmbeddedDocuments("Item", items.map((d: any) => { const c = { ...d }; delete c._id; return c; }));
    const names = made.map((i: any) => `@UUID[${i.uuid}]{${escape(i.name)}${(Number(i.system?.quantity) || 1) > 1 ? ` ×${i.system.quantity}` : ""}}`).join(", ");
    lines.push(i18n("items.found", { actor: escape(crafter.name), body: escape(chosen.name), items: names }));
  }
  if (!lines.length) return;
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: crafter }), content: lines.map((l) => `<p>${l}</p>`).join("") });
}

/* ---------------------------------------------------------------- */
/*  Marking a body: by the GM's client when the user may not          */
/* ---------------------------------------------------------------- */

async function setDone(uuid: string, kind: Kind, by: string): Promise<void> {
  const token: any = await fromUuid(uuid);
  if (!token) return;
  await token.setFlag(MODULE, DONE_FLAG, { ...(token.getFlag(MODULE, DONE_FLAG) ?? {}), [kind]: by });
}

/** flags of this module on a body's token (its loot); by the GM's client when the user may not */
async function setOnBody(uuid: string, flags: Record<string, unknown>): Promise<void> {
  const token: any = await fromUuid(uuid);
  if (!token) return;
  if (token.isOwner) {
    await token.update({ [`flags.${MODULE}`]: flags });
    return;
  }
  if (!(game as any).users.activeGM) return;
  (game as any).socket.emit(SOCKET, { action: "flags", uuid, flags });
}

/** uuid: of the body's token document */
async function markDone(uuid: string, kind: Kind, by: string): Promise<void> {
  const token: any = await fromUuid(uuid);
  if (token?.isOwner) return setDone(uuid, kind, by);
  if (!(game as any).users.activeGM) {
    ui.notifications?.warn(i18n("noGM"));
    return;
  }
  (game as any).socket.emit(SOCKET, { action: "done", uuid, kind, by });
}

/** a GM can reset a body (token, its document or its actor): searched and harvested again */
async function reset(body: any): Promise<void> {
  const isActor = body?.documentName === "Actor";
  const token = tokenOf(isActor ? body : undefined, isActor ? undefined : body);
  if (token?.getFlag(MODULE, DONE_FLAG)) await token.unsetFlag(MODULE, DONE_FLAG);
  if (token?.getFlag(MODULE, LOOT_FLAG)) await token.unsetFlag(MODULE, LOOT_FLAG);
}

Hooks.on("preCreateItem", (item: any) => {
  try {
    trophyOnCreate(item);
  } catch (e) {
    console.error("Beaver's Looting | trophy", e);
  }
});

Hooks.once("ready", () => {
  registerNoStacking();
  (game as any).socket.on(SOCKET, (data: { action?: string; uuid: string; kind: Kind; by: string; flags?: Record<string, unknown> }) => {
    if (!(game as any).users.activeGM?.isSelf) return;
    if (data?.action === "done") setDone(data.uuid, data.kind, data.by).catch((e) => console.error("Beaver's Looting |", e));
    if (data?.action === "flags" && data.flags) setOnBody(data.uuid, data.flags).catch((e) => console.error("Beaver's Looting |", e));
  });
});

Hooks.once("init", () => {
  (game as any).settings.register(MODULE, "showWho", {
    name: i18n("settings.showWho.name"),
    hint: i18n("settings.showWho.hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });
  (game as any).settings.register(MODULE, "checks", {
    name: i18n("settings.checks.name"),
    hint: i18n("settings.checks.hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });
  registerSheet({ searchable: (actor) => searchable(actor), canGiveAny: (kind, actor) => canGiveAny(kind, actor), resetBody: reset });
  (game as any).modules.get(MODULE).api = {
    canLoot, canHarvest, prepare, begin, finish, reset, describe, materialsFor, isLootable, isDead, searchable, searchPin,
    /** the items a search of this body always finds (dropped on its sheet by the Gamemaster) */
    fixedItems: (actor: any, token?: any) => fixedItems(actor, tokenOf(actor, token)),
    /** the loot of a body (actor, token?): kept on its token, else rolled now */
    lootOf: (actor: any, token?: any) => lootOf({ actor, token: tokenOf(actor, token) }),
  };
});

