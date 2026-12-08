// Older recipes in the world (the same file in beavers-looting, beavers-potions, beavers-artificers-crafting).
// A recipe of the world with the name of a compendium recipe replaces it (Beaver's Crafting 5.1), also for players who
// can't see it. After an update of the module the recipes imported before are older copies: the active Gamemaster
// is asked on every login whether to delete them, until they answer (delete or keep) for this version of the module.

const CRAFTING = "beavers-crafting";
const SETTING = "recipesCheckedFor";

const isRecipe = (data) => foundry.utils.getProperty(data, `flags.${CRAFTING}.subtype`) === "Recipe";
const recipeOf = (data) => foundry.utils.getProperty(data, `flags.${CRAFTING}.recipe`) ?? {};
const sourceOf = (item) => item._stats?.compendiumSource ?? item.flags?.core?.sourceId ?? "";

/**
 * module: the module id; prefix: of its lang strings (prefix.outdated.*).
 * Call it at init: registers the setting, asks at ready.
 */
export function checkOutdatedRecipes(module, prefix) {
  Hooks.once("init", () => {
    game.settings.register(module, SETTING, { scope: "world", config: false, type: String, default: "" });
  });
  Hooks.once("ready", () => {
    if (!game.users.activeGM?.isSelf) return;
    ask(module, prefix).catch((e) => console.error(`${module} | older recipes:`, e));
  });
}

/** the recipes of the module's compendiums (those of this world's system), by name */
function packRecipes(module) {
  const byName = new Map();
  for (const pack of game.packs) {
    if (pack.metadata.packageName !== module || pack.documentName !== "Item") continue;
    for (const entry of pack.index) if (isRecipe(entry)) byName.set(entry.name, { pack, id: entry._id });
  }
  return byName;
}

/** the items that are older copies: imported from these compendiums (or of the same name) and not the same recipe */
async function olderCopies(items, module, recipes) {
  const out = [];
  for (const item of items) {
    if (!isRecipe(item)) continue;
    const source = sourceOf(item);
    const fromModule = source.startsWith(`Compendium.${module}.`);
    const entry = recipes.get(item.name);
    // imported from another compendium (another module): not ours
    if (!fromModule && (source.startsWith("Compendium.") || !entry)) continue;
    const original = fromModule ? await fromUuid(source) : await entry.pack.getDocument(entry.id);
    if (!original) continue; // no longer in the compendium: not ours to judge
    if (!foundry.utils.objectsEqual(recipeOf(item), recipeOf(original))) out.push(item);
  }
  return out;
}

async function ask(module, prefix) {
  const version = game.modules.get(module).version;
  if (game.settings.get(module, SETTING) === version) return;
  const done = () => game.settings.set(module, SETTING, version);
  const recipes = packRecipes(module);
  const world = await olderCopies(game.items, module, recipes);
  if (!world.length) return done();
  const onActors = (await olderCopies(game.actors.contents.flatMap((a) => [...a.items]), module, recipes)).length;

  const t = (key, data) => game.i18n.format(`${prefix}.outdated.${key}`, data ?? {});
  const escape = foundry.utils.escapeHTML;
  const title = game.modules.get(module).title;
  const list = world
    .map((i) => `<li>${escape(i.name)}${i.folder ? ` <span class="hint">(${escape(i.folder.name)})</span>` : ""}</li>`)
    .join("");
  const answer = await foundry.applications.api.DialogV2.wait({
    window: { title: t("title", { module: title }) },
    position: { width: 480 },
    content: `<p>${t(world.length === 1 ? "introOne" : "intro", { count: world.length, module: title, version })}</p><ul>${list}</ul>`
      + (onActors ? `<p>${t(onActors === 1 ? "actorsOne" : "actors", { count: onActors })}</p>` : ""),
    buttons: [
      { action: "delete", label: t("delete"), icon: "fas fa-trash", default: true },
      { action: "keep", label: t("keep"), icon: "fas fa-check" },
    ],
    rejectClose: false,
  });
  // closed without an answer: asked again at the next login
  if (answer === "delete") {
    await Item.deleteDocuments(world.map((i) => i.id));
    ui.notifications.info(t(world.length === 1 ? "deletedOne" : "deleted", { count: world.length }));
  }
  if (answer === "delete" || answer === "keep") await done();
}
