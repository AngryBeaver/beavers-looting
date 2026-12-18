#!/usr/bin/env node
// What every monster gives: runs the rules (src/rules.ts) over the monsters of the dnd5e SRD (actors24) and,
// optionally, a JSON list of more monsters ([{name, type, size, cr}], e.g. parsed from D&D Beyond books).
// Prints the materials no monster gives and per monster what each harvest gives.
// Usage: node tools/report.ts [more-monsters.json] [--all]

import { extractPack } from "@foundryvtt/foundryvtt-cli";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { HARVESTS } from "../src/data.ts";
import type { HarvestKind, Info } from "../src/data.ts";

interface Monster {
  name: string;
  type: string;
  size: string;
  cr: number;
  treasure: string[];
  int?: number;
  speaks?: boolean;
  /** SRD or the book of the extra list */
  source: string;
}

interface Row {
  m: Monster;
  loot: boolean;
  harvests: Partial<Record<HarvestKind, string[]>>;
}
import { MATERIALS, materialsFor, isLootable, canGive, normalize, speaksOf } from "../src/rules.ts";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const SRD = path.join(PACKAGE.devDir, "..", "systems", "dnd5e", "packs", "actors24");

async function srdMonsters(): Promise<Monster[]> {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), "blt-pack-"));
  fs.cpSync(SRD, copy, { recursive: true });
  fs.rmSync(path.join(copy, "LOCK"), { force: true });
  const monsters: Monster[] = [];
  await extractPack(copy, copy, {
    transformEntry: (doc: any) => {
      if (doc._key?.startsWith("!actors!") && doc.type === "npc" && doc.system.details.cr != null) {
        const d = doc.system.details;
        monsters.push({ name: doc.name, type: d.type?.value ?? "", size: doc.system.traits?.size ?? "med", cr: Number(d.cr) || 0,
          treasure: [...(d.treasure?.value ?? [])], int: Number(doc.system.abilities?.int?.value) || undefined,
          speaks: speaksOf(doc.system.traits?.languages),
          source: "SRD" });
      }
      return false;
    },
  });
  fs.rmSync(copy, { recursive: true, force: true });
  return monsters;
}

const crOf = (cr: unknown): number => (typeof cr === "string" && cr.includes("/") ? Number(cr.split("/")[0]) / Number(cr.split("/")[1]) : Number(cr) || 0);
const SIZES: Record<string, string> = { tiny: "tiny", small: "sm", medium: "med", large: "lg", huge: "huge", gargantuan: "grg" };

const monsters = await srdMonsters();
const extra = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (extra) {
  for (const m of JSON.parse(fs.readFileSync(extra, "utf8"))) {
    monsters.push({ name: m.name, type: (m.type ?? "").toLowerCase(), size: SIZES[(m.size ?? "").toLowerCase()] ?? "med",
      cr: crOf(m.cr), treasure: [], source: m.book ?? "extra" });
  }
}

const given = new Map<string, string[]>(MATERIALS.map((m) => [m.name, []]));
const rows: Row[] = [];
let lootable = 0, nothing = 0;
for (const m of monsters) {
  const info: Info = { names: normalize(m.name), type: m.type, size: m.size, cr: m.cr, treasure: m.treasure, int: m.int, speaks: m.speaks };
  const loot = isLootable(info);
  if (loot) lootable++;
  const harvests: Row["harvests"] = {};
  for (const kind of Object.keys(HARVESTS) as HarvestKind[]) {
    if (!canGive(kind, info)) continue;
    const names = materialsFor(kind, info).map((x) => x.name);
    harvests[kind] = names;
    for (const name of names) given.get(name)?.push(m.name);
  }
  if (!loot && !Object.keys(harvests).length) nothing++;
  rows.push({ m, loot, harvests });
}

console.log(`${monsters.length} monsters: ${lootable} can be searched, ${nothing} give nothing at all`);
const unused = [...given].filter(([, by]) => !by.length).map(([n]) => n);
console.log(`materials no monster gives (${unused.length}): ${unused.join(", ") || "-"}`);
if (process.argv.includes("--all")) {
  for (const { m, loot, harvests } of rows) {
    const parts = Object.entries(harvests).map(([k, l]) => `${k}: ${(l ?? []).join(", ")}`);
    console.log(`${m.name} (${m.source}, ${m.type}, CR ${m.cr})${loot ? " [search]" : ""} ${parts.join(" | ") || "-"}`);
  }
} else {
  console.log("give nothing:", rows.filter((r) => !r.loot && !Object.keys(r.harvests).length).map((r) => `${r.m.name} (${r.m.type})`).join(", "));
}
