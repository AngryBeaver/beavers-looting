// What a body gives, without Foundry: used by src/main.ts and by tools/report.ts (all monsters at once).
// info: see Info in data.ts

import { LOOT_TYPES, LOOT_TREASURE, LOOT_MIN_INT, LOOT_NAMES, LOOT_FOLK, NO_LOOT_TYPES, NO_LOOT_NAMES, DRAGON_AGE, allMaterials } from "./data.ts";
import type { DragonAge, HarvestKind, Info, Match, Material } from "./data.ts";

export const MATERIALS: Material[] = allMaterials();

/** names as the rules compare them: lower case, typographic apostrophes as plain ones (D&D Beyond writes ’) */
export const normalize = (s: unknown): string => String(s ?? "").toLowerCase().replace(/[‘’ʼ]/g, "'");

/** speaks a language (dnd5e languages: value a Set or list of keys, custom a text); "understands … but can't speak" and
 * telepathy alone are no language */
export function speaksOf(languages: any): boolean {
  if (!languages) return false;
  const value = languages.value;
  if ((value?.size ?? (Array.isArray(value) ? value.length : 0)) > 0) return true;
  return String(languages.custom ?? "").split(";").map((s) => normalize(s).trim())
    .some((s) => s && !/can'?t speak|cannot speak|^telepathy/.test(s));
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** a whole word (or words) of the names: "imp" fits "imp", not "impact" */
export const hasWord = (names: string, word: string): boolean => new RegExp(`(^|[^a-z'])${escape(word)}(e?s)?($|[^a-z'])`).test(names);

/** match: { names, types, not, minCr } — any name or any type fits, none of "not", of CR minCr or more */
export function fits(match: Match, info: Info): boolean {
  if (match.minCr !== undefined && (Number(info.cr) || 0) < match.minCr) return false;
  if (match.not?.some((w) => hasWord(info.names, w))) return false;
  return (match.types ?? []).includes(info.type) || (match.names ?? []).some((w) => hasWord(info.names, w));
}

/** humanoids, creatures with a treasure (Monster Manual 2024; "any" only when they think), thinking creatures (Intelligence 8
 * or more, or speaking a language), folk of other types (kobolds are dragons in 2024); never beasts, plants,
 * constructs, oozes, elementals, nor animals (also talking ones), bodiless creatures and swarms */
export function isLootable(info: Info): boolean {
  if (LOOT_FOLK.some((w) => hasWord(info.names, w))) return true;
  if (NO_LOOT_TYPES.includes(info.type)) return false;
  if (LOOT_NAMES.some((w) => hasWord(info.names, w))) return true;
  if (LOOT_TYPES.includes(info.type)) return true;
  if (NO_LOOT_NAMES.some((w) => hasWord(info.names, w))) return false;
  // "any" (mostly a hoard in the lair) is not in LOOT_TREASURE: such a creature carries coins only when it thinks
  return info.treasure.some((t) => LOOT_TREASURE.includes(t)) || (info.int ?? 0) >= LOOT_MIN_INT || !!info.speaks;
}

/** the materials of a harvest that fit the body; of each slot only the first */
export function materialsFor(kind: HarvestKind, info: Info): Material[] {
  const slots = new Set<string>();
  const found: Material[] = [];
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
export const dragonAge = (info: Info): DragonAge => DRAGON_AGE.find((a) => hasWord(info.names, a.word)) ?? DRAGON_AGE[1];

/** is there anything to harvest of this kind (scales of a wyrmling, a heartstone of a young dragon: no) */
export function canGive(kind: HarvestKind, info: Info): boolean {
  return materialsFor(kind, info).some((m) =>
    m.qty === "dragon" ? !!dragonAge(info).scales : m.chance === "heartstone" ? dragonAge(info).heartstone > 0 : true);
}
