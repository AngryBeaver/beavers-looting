// What a body gives, without Foundry: used by src/main.js and by tools/report.mjs (all monsters at once).
// info: { names: "lower case names, | separated", type, size, cr, treasure: [] }

import { LOOT_TYPES, LOOT_TREASURE, LOOT_NAMES, LOOT_FOLK, NO_LOOT_TYPES, DRAGON_AGE, allMaterials } from "./data.js";

export const MATERIALS = allMaterials();

/** names as the rules compare them: lower case, typographic apostrophes as plain ones (D&D Beyond writes ’) */
export const normalize = (s) => String(s ?? "").toLowerCase().replace(/[‘’ʼ]/g, "'");

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** a whole word (or words) of the names: "imp" fits "imp", not "impact" */
export const hasWord = (names, word) => new RegExp(`(^|[^a-z'])${escape(word)}(e?s)?($|[^a-z'])`).test(names);

/** match: { names, types, not } — any name or any type fits, none of "not" */
export function fits(match, info) {
  if (match.not?.some((w) => hasWord(info.names, w))) return false;
  return (match.types ?? []).includes(info.type) || (match.names ?? []).some((w) => hasWord(info.names, w));
}

/** humanoids, creatures with individual treasure, folk of other types (kobolds are dragons in 2024) */
export function isLootable(info) {
  if (LOOT_FOLK.some((w) => hasWord(info.names, w))) return true;
  if (NO_LOOT_TYPES.includes(info.type)) return false;
  return LOOT_TYPES.includes(info.type) || info.treasure.some((t) => LOOT_TREASURE.includes(t))
    || LOOT_NAMES.some((w) => hasWord(info.names, w));
}

/** the materials of a harvest that fit the body; of each slot only the first */
export function materialsFor(kind, info) {
  const slots = new Set();
  const found = [];
  for (const material of MATERIALS) {
    if (material.kind !== kind || !fits(material.match, info)) continue;
    if (material.slot) {
      if (slots.has(material.slot)) continue;
      slots.add(material.slot);
    }
    found.push(material);
  }
  return found;
}

/** the age of a dragon by its name; no age word: young */
export const dragonAge = (info) => DRAGON_AGE.find((a) => hasWord(info.names, a.word)) ?? DRAGON_AGE[1];

/** is there anything to harvest of this kind (scales of a wyrmling, a heartstone of a young dragon: no) */
export function canGive(kind, info) {
  return materialsFor(kind, info).some((m) =>
    m.qty === "dragon" ? !!dragonAge(info).scales : m.chance === "heartstone" ? dragonAge(info).heartstone > 0 : true);
}
