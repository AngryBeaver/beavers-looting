// The migrations of a world: one step per version, run once by the active Gamemaster at ready; the world setting
// migratedVersion keeps the last step done, so a step never runs again.
// - 2.6.0: a body is a cost of the recipes, marked by Beaver's Crafting (5.8.0). A body searched or harvested before
//   kept looting's own flag "done" ({ kind: name of who did it }) on its token: it becomes crafting's mark of that kind
//   (flags.beavers-crafting.used[<bodyKey(kind)>] = { by: [actor uuids], at, name: the recipe's name }), so it is still
//   used up and the Gamemaster sees it in the Crafting section. The name is looked up among the actors (and the
//   characters of users of that name); one that is not found leaves the mark without a name.

import { HARVESTS, LOOT, bodyKey } from "./data.ts";
import type { HarvestKind, Kind } from "./data.ts";

const MODULE = "beavers-looting";
const CRAFTING = "beavers-crafting";
const SETTING = "migratedVersion";
const g = () => globalThis as any;

interface Step {
  version: string;
  run(): Promise<number>;
  /** told the Gamemaster when n documents changed */
  message: string;
}

const recipeName = (kind: Kind): string => (kind === "loot" ? LOOT.name : HARVESTS[kind as HarvestKind]?.name ?? kind);

/** the actor uuid of who did it: an actor of that name, else the character of a user of that name */
function crafterOf(name: string): string | undefined {
  const game = g().game;
  return game.actors?.getName?.(name)?.uuid ?? game.users?.getName?.(name)?.character?.uuid;
}

/** 2.6.0: looting's "done" on every token of every scene → crafting's marks */
async function doneToMarks(): Promise<number> {
  const game = g().game;
  let changed = 0;
  for (const scene of game.scenes ?? []) {
    for (const token of scene.tokens ?? []) {
      const done = token.flags?.[MODULE]?.done;
      if (!done || typeof done !== "object") continue;
      const update: Record<string, unknown> = {};
      for (const [kind, by] of Object.entries(done)) {
        const key = bodyKey(kind as Kind);
        if (token.flags?.[CRAFTING]?.used?.[key]) continue;
        const uuid = typeof by === "string" ? crafterOf(by) : undefined;
        update[`flags.${CRAFTING}.used.${key}`] = { by: uuid ? [uuid] : [], at: game.time?.worldTime ?? 0, name: recipeName(kind as Kind) };
      }
      if (Object.keys(update).length) await token.update(update);
      await token.unsetFlag(MODULE, "done");
      changed++;
    }
  }
  return changed;
}

const STEPS: Step[] = [
  { version: "2.6.0", run: doneToMarks, message: "Beaver's Looting 2.6.0: {n} searched or harvested bodies are now marked by Beaver's Crafting (see its Crafting section on the sheet)." },
];

export function registerMigrations() {
  g().game.settings.register(MODULE, SETTING, { scope: "world", config: false, type: String, default: "" });
}

/** runs the steps the world has not done yet (the active Gamemaster only) */
export async function migrateWorld() {
  const game = g().game;
  if (!game.users?.activeGM?.isSelf) return;
  const newer = g().foundry.utils.isNewerVersion;
  for (const step of STEPS) {
    const done = String(game.settings.get(MODULE, SETTING) ?? "");
    if (done && !newer(step.version, done)) continue;
    const n = await step.run();
    await game.settings.set(MODULE, SETTING, step.version);
    if (n > 0) g().ui.notifications?.info(step.message.replace("{n}", String(n)));
  }
}
