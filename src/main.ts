// Beaver's Looting (dnd5e): search dead creatures and harvest them, with recipes of Beaver's Crafting.
// The recipes of the compendiums are started from a token (right-click a dead creature). They are thin: their AnyOf
// asks this module whether a body fits, their macro asks it what the body gives (src/data.ts, src/rules.ts).
// - each kind (search, butcher, skin, …) can be done once per body: a flag on the body's token (not its actor: on an
//   unlinked token that would reset the token's changes, e.g. its hit points, Foundry 14); players can't change the
//   GM's tokens, so the GM's client sets it (socket)
// - search: coins (rolled by challenge rating) come with the other results, gems and curios are rolled from tables
// - harvest: the skill check and the results are set when the crafting starts
// The AnyOfs and recipe macros of the compendiums call game.modules.get("beavers-looting").api.

import { HARVESTS, TABLE_NAMES, bandOf, SIZE_DC, SIZE_QTY } from "./data.ts";
import type { HarvestKind, Info, Kind, Material } from "./data.ts";
import { isLootable, materialsFor, dragonAge, canGive, normalize } from "./rules.ts";

const MODULE = "beavers-looting";
const SOCKET = `module.${MODULE}`;
/** flag on the body's token: { loot: "<name of who did it>", butcher: … } */
const DONE_FLAG = "done";
const PACKS = { loot: `${MODULE}.looting`, tables: `${MODULE}.looting-tables`, harvest: `${MODULE}.harvesting` };

// Foundry's documents (actors, tokens) of the versions this module runs on (13, 14) are newer than the types:
// "game as any", read when it is used (the module is loaded before Foundry creates game)

/** what was decided when the body was chosen; it travels in the macro of the crafting */
interface Chosen {
  /** uuid of the body's token document */
  body?: string;
  name: string;
  coins?: { amount: number; currency: string };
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

/* ---------------------------------------------------------------- */
/*  AnyOf: which bodies fit a recipe                                  */
/* ---------------------------------------------------------------- */

/** "Search the Body": a dead creature that carries something, not searched yet */
function canLoot(actor: any, token?: any): boolean {
  if (!isDead(actor) || doneBy(actor, token, "loot")) return false;
  return isLootable(describe(actor, token));
}

/** a harvest: a dead creature that gives something of this kind, not harvested this way yet */
function canHarvest(kind: HarvestKind, actor: any, token?: any): boolean {
  if (!isDead(actor) || doneBy(actor, token, kind)) return false;
  return canGive(kind, describe(actor, token));
}

/* ---------------------------------------------------------------- */
/*  Recipe macro: requiredChosen → prepare, start → begin, finish     */
/* ---------------------------------------------------------------- */

const indexes: Record<string, Promise<any[]>> = {};
async function indexOf(packId: string): Promise<any[]> {
  indexes[packId] ??= (game as any).packs.get(packId)?.getIndex({ fields: ["img", "type"] }).then((index) => [...index]) ?? Promise.resolve([]);
  return indexes[packId];
}

/** a result line for the recipe: an item or a roll table of our compendiums, by name */
async function resultOf(packId: string, name: string, quantity: number, type: "Item" | "RollTable" = "Item"): Promise<Component> {
  const entry = (await indexOf(packId)).find((e) => e.name === name);
  if (!entry) throw new Error(i18n("missing", { name, pack: packId }));
  const uuid = entry.uuid ?? `Compendium.${packId}.${type}.${entry._id}`;
  return beaversSystemInterface.componentCreate({
    id: entry._id, uuid, name: entry.name, img: entry.img, type, quantity, itemType: entry.type ?? "loot",
  } as ComponentData);
}

/** every result its own line (lines are "and", entries of a line "or") */
function setResults(recipeData: any, components: Component[]): void {
  recipeData.output = Object.fromEntries(components.map((c, i) => [String(i + 1), { [`r${i + 1}`]: c }]));
}

/** the body chosen in Required: the token's actor (unlinked tokens: the token's own actor) */
async function bodyOf(component: ComponentData): Promise<Body | undefined> {
  if (component?.type !== "Actor" || !component.uuid) return undefined;
  const actor: any = await fromUuid(component.uuid);
  return actor ? { actor, token: tokenOf(actor) } : undefined;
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
  const ors: SerializedCheck[] = skills.map((skill) => ({ type: "SkillTest", data: { dc, skill } }));
  const kit = harvest.tool ? poisonersKitOf(crafter) : undefined;
  if (kit) ors.push({ type: "ToolTest", data: { dc, tool: kit } });
  return {
    fails: 1, consume: true, failsInARow: false,
    ands: { 1: { hits: 1, ors: Object.fromEntries(ors.map((o, i) => [String(i + 1), o])) } },
  };
}

/**
 * The macro of a started crafting: what was decided when the body was chosen travels in it. Crafting keeps only its
 * own fields of a recipe when it waits for the player (setting "Time to craft: by interaction"), the macro is one.
 */
function startedMacro(kind: Kind, chosen: Chosen): string {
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
async function prepare(kind: Kind, component: ComponentData, recipeData: any, preview: boolean, crafter?: any): Promise<void> {
  const body = await bodyOf(component);
  if (!body) return;
  const info = describe(body.actor, body.token);
  const results: Component[] = [];
  const chosen: Chosen = { body: body.token?.uuid, name: body.token?.name ?? body.actor.name };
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
    recipeData.beaversTests = checkFor(kind, info, crafter);
  }
  setResults(recipeData, results);
  if (!preview && chosen.body) recipeData.macro = startedMacro(kind, chosen);
}

/** macro "start": the crafting has started, the body is marked (one try) */
async function begin(kind: Kind, chosen: Chosen, crafter: any): Promise<void> {
  if (chosen?.body) await markDone(chosen.body, kind, crafter?.name ?? (game as any).user.name);
}

/** macro "finish": a search that succeeded brings the coins, with the other results */
async function finish(kind: Kind, chosen: Chosen, crafter: any, success: boolean): Promise<void> {
  if (kind !== "loot" || !success || !chosen?.coins) return;
  const { amount, currency } = chosen.coins;
  if (amount > 0) await beaversSystemInterface.actorCurrenciesAdd(crafter, { [currency]: amount }, false);
  const escape = (s: string): string => (foundry.utils as any).escapeHTML(s);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: crafter }),
    content: `<p>${i18n(amount > 0 ? "coins.found" : "coins.none", {
      actor: escape(crafter.name), body: escape(chosen.name), amount, currency,
    })}</p>`,
  });
}

/* ---------------------------------------------------------------- */
/*  Marking a body: by the GM's client when the user may not          */
/* ---------------------------------------------------------------- */

async function setDone(uuid: string, kind: Kind, by: string): Promise<void> {
  const token: any = await fromUuid(uuid);
  if (!token) return;
  await token.setFlag(MODULE, DONE_FLAG, { ...(token.getFlag(MODULE, DONE_FLAG) ?? {}), [kind]: by });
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
}

Hooks.once("ready", () => {
  (game as any).socket.on(SOCKET, (data: { action?: string; uuid: string; kind: Kind; by: string }) => {
    if (data?.action !== "done" || !(game as any).users.activeGM?.isSelf) return;
    setDone(data.uuid, data.kind, data.by).catch((e) => console.error("Beaver's Looting |", e));
  });
});

Hooks.once("init", () => {
  (game as any).modules.get(MODULE).api = { canLoot, canHarvest, prepare, begin, finish, reset, describe, materialsFor, isLootable, isDead };
});
