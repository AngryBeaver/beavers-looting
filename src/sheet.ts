// The Loot section of the NPC sheet (dnd5e), for the Gamemaster only, under Treasure in the sidebar:
// - a pill for each thing a dead body of this creature allows (Search the Body, Butcher, …); only those it allows
// - Search the Body is the Gamemaster's to decide: a click cycles automatic → always → never (flag "search" on the
//   actor: all its tokens). Always: it is searched like a creature that carries coins (other modules: gear too)
// - items dropped onto the section are found by the search, besides what is rolled; the NPC's inventory stays as it
//   is (its items are made for its stat block). Dropped on an unlinked token's sheet: that body only (flag "items" on
//   the token); else on the actor: every body of it. Kept as a BSI component with the complete item (jsonData): a
//   result of the search as it is, the item is created from that json
// - Reset Loot, when a body was searched or harvested: searched and harvested again, its loot rolled anew; the line
//   who did what (setting "showWho")

import { HARVESTS, LOOT } from "./data.ts";
import type { HarvestKind, Kind } from "./data.ts";

export const MODULE = "beavers-looting";
const KINDS: Kind[] = ["loot", "butcher", "skin", "trophy", "venom", "essence"];
export type Pin = "always" | "never";

/** what the section asks the rest of the module */
export interface SheetApi {
  searchable(actor: any): boolean;
  canGiveAny(kind: HarvestKind, actor: any): boolean;
  resetBody(token: any): Promise<void>;
}

const i18n = (key: string, data?: Record<string, unknown>): string =>
  data ? (game as any).i18n.format(`beaversLooting.${key}`, data) : (game as any).i18n.localize(`beaversLooting.${key}`);
const escape = (s: unknown): string => (foundry.utils as any).escapeHTML(String(s ?? ""));

/** the actor of the sidebar an actor (also a token's own) is made from */
export function baseActor(actor: any): any {
  if (!actor?.isToken) return actor;
  return (game as any).actors.get(actor.token?.actorId) ?? actor;
}

/** the Gamemaster's choice for Search the Body (none: automatic) */
export function searchPin(actor: any): Pin | undefined {
  const pin = baseActor(actor)?.flags?.[MODULE]?.search;
  return pin === "always" || pin === "never" ? pin : undefined;
}

/** where items dropped on this sheet are kept: an unlinked token (that body), else the actor (every body) */
function holderOf(actor: any): any {
  return actor?.isToken ? actor.token : baseActor(actor);
}

/** the items a search of this body always finds (BSI components with jsonData): the actor's, then its token's */
export function fixedItems(actor: any, token?: any): any[] {
  const own = baseActor(actor)?.flags?.[MODULE]?.items;
  const body = token?.flags?.[MODULE]?.items;
  return [...(Array.isArray(own) ? own : []), ...(Array.isArray(body) ? body : [])].filter(Boolean);
}

/** a component of a development build of 2.2.0 (item data, flags.beavers-looting.from): as a BSI component */
function componentOfData(data: any): any {
  if (data?.jsonData) return data;
  const { from, ...own } = data?.flags?.[MODULE] ?? {};
  const json = { ...data, flags: { ...data?.flags } };
  if (Object.keys(own).length) json.flags[MODULE] = own;
  else delete json.flags[MODULE];
  const uuid = from ?? data?._stats?.compendiumSource ?? "";
  return { id: uuid.split(".").pop() ?? "", uuid, type: "Item", name: data?.name, img: data?.img,
    quantity: Number(data?.system?.quantity) || 1, itemType: data?.type, jsonData: json };
}

/**
 * an item dropped on the sheet as an entry of a body's loot: { uuid, name, img, qty, flags, component }. The search
 * gives the component as its result (the item is created from its jsonData, its chat card lists it); flags: the
 * item's own, for other modules to see and add to (Imbued Gear: sockets, loot level), merged onto the created item
 */
export function lootEntryOf(stored: any): any {
  const component = (foundry.utils as any).deepClone(componentOfData(stored));
  const flags = component.jsonData?.flags ?? {};
  return { uuid: component.uuid, name: component.name, img: component.img, qty: Number(component.quantity) || 1,
    ...(Object.keys(flags).length ? { flags: (foundry.utils as any).deepClone(flags) } : {}), component };
}

/** the body a sheet stands for: an unlinked token's, or a linked actor's token; none for an actor of the sidebar */
function bodyToken(actor: any): any {
  if (actor?.isToken) return actor.token;
  if (!actor?.prototypeToken?.actorLink) return undefined;
  return actor.getActiveTokens?.(true, true)?.[0];
}

/** the dropped item as a BSI component with the complete item (jsonData), without what belongs to where it came from */
async function componentOfDrop(dropData: any): Promise<any | undefined> {
  if (dropData?.type !== "Item") return undefined;
  const item: any = await (Item as any).implementation.fromDropData(dropData);
  if (!item) return undefined;
  const component: any = { ...(globalThis as any).beaversSystemInterface.componentFromEntity(item, true) };
  delete component.getEntity;
  delete component.isSame;
  const json = item.toObject();
  delete json._id;
  delete json.folder;
  delete json.sort;
  delete json.ownership;
  const source = item.pack ? item.uuid : item._stats?.compendiumSource ?? undefined;
  json._stats = source ? { compendiumSource: source } : {};
  component.jsonData = json;
  return JSON.parse(JSON.stringify(component));
}

function dragEventData(event: DragEvent): any {
  const editor = (foundry as any).applications?.ux?.TextEditor?.implementation ?? (globalThis as any).TextEditor;
  try {
    return editor.getDragEventData(event);
  } catch {
    return undefined;
  }
}

function pill(label: string, tooltip: string, extra = "", data = ""): string {
  return `<li class="pill ${extra}" ${data} data-tooltip="${escape(tooltip)}"><span class="label">${escape(label)}</span></li>`;
}

const qtyOf = (d: any): number => Number(d.quantity ?? d.system?.quantity) || 1;

/** the section's html */
function sectionHtml(actor: any, api: SheetApi): string {
  const pin = searchPin(actor);
  const searchable = api.searchable(actor);
  const pinLabel = pin ? ` (${i18n(`sheet.pin.${pin}`)})` : "";
  const pills = [
    pill(`${LOOT.name}${pinLabel}`, i18n(`sheet.search.${pin ?? (searchable ? "auto" : "off")}`),
      `${MODULE}-search${searchable ? "" : ` ${MODULE}-off`}${pin ? ` ${MODULE}-pinned` : ""}`, `data-${MODULE}="search"`),
  ];
  for (const kind of KINDS) {
    if (kind === "loot") continue;
    if (api.canGiveAny(kind as HarvestKind, actor)) pills.push(pill(HARVESTS[kind as HarvestKind].name, i18n("sheet.harvest")));
  }

  const holder = holderOf(actor);
  const own = baseActor(actor)?.flags?.[MODULE]?.items ?? [];
  const body = actor?.isToken ? actor.token?.flags?.[MODULE]?.items ?? [] : [];
  const row = (d: any, where: "actor" | "token", i: number) =>
    `<li class="${MODULE}-item" data-tooltip="${escape(i18n(where === "token" ? "sheet.items.token" : "sheet.items.actor", { name: baseActor(actor)?.name }))}">`
    + `<img src="${escape(d.img)}" alt=""><span>${escape(d.name)}${qtyOf(d) > 1 ? ` ×${qtyOf(d)}` : ""}</span>`
    + `<a class="${MODULE}-remove" data-${MODULE}="remove" data-where="${where}" data-index="${i}" data-tooltip="${escape(i18n("sheet.items.remove"))}"><i class="fa-solid fa-xmark" inert></i></a></li>`;
  const items = [...own.map((d: any, i: number) => row(d, "actor", i)), ...body.map((d: any, i: number) => row(d, "token", i))];

  const token = bodyToken(actor);
  const done: Record<string, string> = token?.flags?.[MODULE]?.done ?? {};
  const resettable = !!token && (Object.keys(done).length > 0 || !!token.flags?.[MODULE]?.loot);
  let who = "";
  if (resettable && (game as any).settings.get(MODULE, "showWho")) {
    who = KINDS.filter((k) => done[k]).map((k) => escape(i18n(`sheet.done.${k}`, { name: done[k] }))).join(" · ");
  }

  return `<div class="pills-group ${MODULE}-section">
    <h3 class="icon"><i class="fa-solid fa-sack-dollar"></i><span class="roboto-upper">${escape(i18n("sheet.title"))}</span></h3>
    <ul class="pills">${pills.join("")}</ul>
    ${items.length ? `<ul class="${MODULE}-items">${items.join("")}</ul>` : ""}
    <div class="${MODULE}-drop" data-tooltip="${escape(i18n(holder === actor?.token ? "sheet.drop.token" : "sheet.drop.actor"))}">${escape(i18n("sheet.drop.label"))}</div>
    ${resettable ? `<div class="${MODULE}-done">${who ? `<span>${who}</span>` : ""}<button type="button" data-${MODULE}="reset"><i class="fa-solid fa-rotate-left" inert></i> ${escape(i18n("sheet.reset"))}</button></div>` : ""}
  </div>`;
}

async function cyclePin(actor: any) {
  const base = baseActor(actor);
  const next = { undefined: "always", always: "never", never: undefined }[String(searchPin(actor))] as Pin | undefined;
  if (next) await base.setFlag(MODULE, "search", next);
  else await base.unsetFlag(MODULE, "search");
}

async function addItem(actor: any, data: any) {
  const holder = holderOf(actor);
  const items = [...(holder.flags?.[MODULE]?.items ?? []), data];
  await holder.setFlag(MODULE, "items", items);
}

async function removeItem(actor: any, where: string, index: number) {
  const holder = where === "token" ? actor.token : baseActor(actor);
  const items = [...(holder?.flags?.[MODULE]?.items ?? [])];
  if (!holder || index < 0 || index >= items.length) return;
  items.splice(index, 1);
  if (items.length) await holder.update({ [`flags.${MODULE}.items`]: items });
  else await holder.unsetFlag(MODULE, "items");
}

/** adds the section to an NPC sheet that renders (Gamemaster only) */
export function registerSheet(api: SheetApi) {
  const render = (app: any, element: HTMLElement | any) => {
    const root: HTMLElement | undefined = element instanceof HTMLElement ? element : element?.[0] ?? app.element;
    const actor = app.document ?? app.actor;
    if (!(game as any).user?.isGM || actor?.documentName !== "Actor" || actor.type !== "npc" || !root) return;
    const sidebar = root.querySelector(".sidebar");
    if (!sidebar) return;
    sidebar.querySelector(`.${MODULE}-section`)?.remove();
    const holder = document.createElement("div");
    try {
      holder.innerHTML = sectionHtml(actor, api);
    } catch (e) {
      console.error("Beaver's Looting | sheet", e);
      return;
    }
    const section = holder.firstElementChild as HTMLElement;
    sidebar.append(section);
    const rerender = () => app.render();
    const run = (fn: () => Promise<unknown>) => fn().then(rerender).catch((e) => console.error("Beaver's Looting | sheet", e));

    section.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest(`[data-${MODULE}]`) as HTMLElement | null;
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      const what = target.dataset[MODULE.replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
      if (what === "search") run(() => cyclePin(actor));
      if (what === "remove") run(() => removeItem(actor, target.dataset.where ?? "", Number(target.dataset.index)));
      if (what === "reset") run(() => api.resetBody(bodyToken(actor)));
    });
    // a drop here is the loot's, never the sheet's (that would put the item in the NPC's inventory)
    section.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.stopPropagation();
      section.classList.add(`${MODULE}-over`);
    });
    section.addEventListener("dragleave", () => section.classList.remove(`${MODULE}-over`));
    section.addEventListener("drop", (event) => {
      event.preventDefault();
      event.stopPropagation();
      section.classList.remove(`${MODULE}-over`);
      const data = dragEventData(event);
      run(async () => {
        const item = await componentOfDrop(data);
        if (item) await addItem(actor, item);
      });
    });
  };
  Hooks.on("renderActorSheetV2", render);
  Hooks.on("renderActorSheet", render);
}
