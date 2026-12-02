import {
  emptyDocument,
  type GameDocument,
  type Io,
  type Process,
  type Site,
  type Stock,
} from "@pcp/schema";
import { toKebabId, uniqueId } from "./ids.js";

type Loose = Record<string, unknown>;

function asRecord(value: unknown): Loose | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Loose)
    : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function listField(record: Loose, ...keys: string[]): unknown[] {
  for (const key of keys) {
    if (Array.isArray(record[key])) return record[key] as unknown[];
  }
  return [];
}

function ioFromV1(raw: unknown): Io | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  const item = asString(rec.item) || asString(rec.itemId) || asString(rec.id);
  if (!item) return null;
  const amount = asNumber(rec.amount) ?? asNumber(rec.count) ?? 1;
  return { stock: toKebabId(item), amount };
}

export function isV1Document(data: unknown): boolean {
  const rec = asRecord(data);
  if (!rec) return false;
  if (rec.dataType === "game-pack") return false;
  if (typeof rec.dataType === "string" && rec.dataType !== "game-pack") {
    return [
      "items",
      "recipes",
      "buildings",
      "workers",
      "entities",
      "advanced-recipes",
      "full-state",
    ].includes(String(rec.dataType));
  }
  return (
    Array.isArray(rec.items) ||
    Array.isArray(rec.recipes) ||
    Array.isArray(rec.buildings) ||
    Array.isArray(rec.workers) ||
    Array.isArray(rec.entities) ||
    Array.isArray(rec.advancedRecipes)
  );
}

export function documentFromV1(
  data: unknown,
  meta: { gameId?: string; name?: string } = {},
): GameDocument {
  const rec = asRecord(data) ?? {};
  const usedStocks = new Set<string>();
  const usedSites = new Set<string>();
  const usedProcesses = new Set<string>();
  const stocks: Stock[] = [];
  const sites: Site[] = [];
  const processes: Process[] = [];

  for (const raw of asArray(rec.items)) {
    const item = asRecord(raw);
    if (!item) continue;
    const name = asString(item.name, asString(item.id, "item"));
    const id = uniqueId(asString(item.id, name), usedStocks);
    const ticker = asString(item.ticker);
    const category = asString(item.category);
    stocks.push({
      id,
      name,
      tags: category ? [toKebabId(category)] : [],
      ticker: ticker ? ticker.slice(0, 8) : undefined,
      custom: {},
    });
  }

  for (const raw of [...asArray(rec.buildings), ...asArray(rec.entities)]) {
    const building = asRecord(raw);
    if (!building) continue;
    const name = asString(building.name, asString(building.id, "site"));
    const id = uniqueId(asString(building.id, name), usedSites);
    const category = asString(building.category);
    sites.push({
      id,
      name,
      tags: category ? [toKebabId(category)] : [],
      phases: [],
      state: {},
      custom: {},
    });
  }

  function processFromRecipe(raw: unknown, kind: "recipe" | "advanced"): void {
    const recipe = asRecord(raw);
    if (!recipe) return;
    const name = asString(recipe.name, asString(recipe.id, "process"));
    const id = uniqueId(asString(recipe.id, name), usedProcesses);
    const category = asString(recipe.category);
    const ingredients = listField(
      recipe,
      "ingredients",
      "ingredient_list",
      "ingredientslist",
    )
      .map(ioFromV1)
      .filter((io): io is Io => io !== null);
    const outputs = listField(recipe, "outputs", "output_list", "outputslist")
      .map(ioFromV1)
      .filter((io): io is Io => io !== null);
    const siteTag = category ? toKebabId(category) : undefined;
    const siteId = siteTag
      ? sites.find((s) => s.tags.includes(siteTag))?.id
      : undefined;
    processes.push({
      id,
      name,
      tags: category ? [toKebabId(category)] : [],
      sites: siteId ? [siteId] : [],
      anySite: false,
      requiredIn: ingredients,
      optionalIn: [],
      outputs,
      duration: asNumber(recipe.duration),
      conditions: [],
      effects: [],
      custom: kind === "advanced" ? { v1: "advanced-recipe" } : {},
    });
    for (const io of [...ingredients, ...outputs]) {
      if (usedStocks.has(io.stock)) continue;
      usedStocks.add(io.stock);
      stocks.push({ id: io.stock, name: io.stock, tags: [], custom: {} });
    }
  }

  for (const raw of asArray(rec.recipes)) processFromRecipe(raw, "recipe");
  for (const raw of asArray(rec.advancedRecipes)) {
    processFromRecipe(raw, "advanced");
  }

  for (const raw of asArray(rec.workers)) {
    const worker = asRecord(raw);
    if (!worker) continue;
    const name = asString(worker.name, asString(worker.id, "labor"));
    const id = uniqueId(asString(worker.id, name), usedStocks);
    stocks.push({
      id,
      name,
      tags: ["labor"],
      custom: { v1: "worker" },
    });
  }

  return emptyDocument({
    gameId: meta.gameId ?? toKebabId(asString(rec.gameId, "v1-import")),
    name: meta.name ?? asString(rec.name, "v1 import"),
    stocks,
    sites,
    processes,
  });
}
