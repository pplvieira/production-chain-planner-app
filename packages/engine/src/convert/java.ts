import {
  emptyDocument,
  type GameDocument,
  type Io,
  type Process,
  type Scalar,
  type Site,
  type Stock,
} from "@pcp/schema";
import { toKebabId, uniqueId } from "./ids.js";

export type JavaIo = {
  item_name: string;
  count: number;
  countExpr?: string;
  probability: number;
};

export type JavaItem = {
  name: string;
  category: string;
  weight: number;
  isDurable: boolean;
  isStorable: boolean;
  storageSpace: number;
  howLongToGoBad: number;
  isTransportable: boolean;
};

export type JavaRecipe = {
  name: string;
  category: string;
  description: string;
  n_ingredients: number;
  n_outputs: number;
  duration: number;
  durationExpr?: string;
  enabled: boolean;
  ingredientslist: JavaIo[];
  outputslist: JavaIo[];
};

export type JavaBuildingType = {
  name: string;
  description: string;
  category: string;
  baseEfficiency: number;
  baseDegradationRate: number;
  buildingCost: JavaIo[];
  n_upgrades: number;
  upgrades: unknown[];
  recipeHandler: {
    baseNumOperations: number;
    baseRecipeCategories: string[];
  };
  defaultState?: Record<string, Scalar>;
  phases?: string[];
  type: "ProductionBuildingType";
};

/** Type registries only — never BuildingInstance / ProductionBuildingInstance. */
export type JavaPack = {
  items: Record<string, JavaItem>;
  recipes: JavaRecipe[];
  buildings: { buildings: JavaBuildingType[] };
};

function stockName(document: GameDocument, id: string): string {
  return document.stocks.find((s) => s.id === id)?.name ?? id;
}

function toJavaIo(document: GameDocument, io: Io): JavaIo {
  if (typeof io.amount === "number") {
    return { item_name: stockName(document, io.stock), count: io.amount, probability: 1 };
  }
  return {
    item_name: stockName(document, io.stock),
    count: 0,
    countExpr: io.amount,
    probability: 1,
  };
}

export function documentToJava(document: GameDocument): JavaPack {
  const items: Record<string, JavaItem> = {};
  for (const stock of document.stocks) {
    items[stock.name] = {
      name: stock.name,
      category: stock.tags[0] ?? "Stock",
      weight: 1,
      isDurable: true,
      isStorable: true,
      storageSpace: 1,
      howLongToGoBad: 100,
      isTransportable: true,
    };
  }

  const recipes: JavaRecipe[] = document.processes.map((process) => {
    const duration =
      typeof process.duration === "number" ? process.duration : 0;
    const recipe: JavaRecipe = {
      name: process.name,
      category: process.tags[0] ?? process.sites[0] ?? "Process",
      description: process.id,
      n_ingredients: process.requiredIn.length,
      n_outputs: process.outputs.length,
      duration,
      enabled: true,
      ingredientslist: process.requiredIn.map((io) => toJavaIo(document, io)),
      outputslist: process.outputs.map((io) => toJavaIo(document, io)),
    };
    if (typeof process.duration === "string") recipe.durationExpr = process.duration;
    return recipe;
  });

  const buildings: JavaBuildingType[] = document.sites.map((site) => {
    const categories = [
      ...new Set(
        document.processes
          .filter((p) => p.anySite || p.sites.includes(site.id))
          .map((p) => p.tags[0] ?? p.sites[0] ?? site.id),
      ),
    ];
    const building: JavaBuildingType = {
      name: site.name,
      description: site.id,
      category: site.tags[0] ?? "Site",
      baseEfficiency: 1,
      baseDegradationRate: 1,
      buildingCost: [],
      n_upgrades: 0,
      upgrades: [],
      recipeHandler: {
        baseNumOperations: 0,
        baseRecipeCategories: categories,
      },
      type: "ProductionBuildingType",
    };
    if (Object.keys(site.state).length > 0) building.defaultState = site.state;
    if (site.phases.length > 0) building.phases = site.phases;
    return building;
  });

  return { items, recipes, buildings: { buildings } };
}

type Loose = Record<string, unknown>;

function asRecord(value: unknown): Loose | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Loose)
    : null;
}

export function isJavaPack(data: unknown): boolean {
  const rec = asRecord(data);
  if (!rec) return false;
  if (rec.dataType === "game-pack") return false;
  const items = rec.items;
  const recipes = rec.recipes;
  const buildings = asRecord(rec.buildings)?.buildings;
  const itemObject = items && typeof items === "object" && !Array.isArray(items);
  const typedBuilding =
    Array.isArray(buildings) &&
    buildings.some((b) => asRecord(b)?.type === "ProductionBuildingType");
  return Boolean(itemObject && Array.isArray(recipes)) || typedBuilding;
}

function ioFromJava(raw: unknown): Io | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  const name = typeof rec.item_name === "string" ? rec.item_name : "";
  if (!name) return null;
  const countExpr = typeof rec.countExpr === "string" ? rec.countExpr : undefined;
  const count = typeof rec.count === "number" ? rec.count : 1;
  return { stock: toKebabId(name), amount: countExpr ?? count };
}

export function documentFromJava(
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

  const items = asRecord(rec.items) ?? {};
  for (const [key, raw] of Object.entries(items)) {
    const item = asRecord(raw);
    const name = (item && typeof item.name === "string" ? item.name : key) || key;
    const id = uniqueId(name, usedStocks);
    const category = item && typeof item.category === "string" ? item.category : "";
    stocks.push({
      id,
      name,
      tags: category ? [toKebabId(category)] : [],
      custom: {},
    });
  }

  const buildingList = Array.isArray(asRecord(rec.buildings)?.buildings)
    ? (asRecord(rec.buildings)?.buildings as unknown[])
    : [];
  const categoryToSite = new Map<string, string>();
  for (const raw of buildingList) {
    const b = asRecord(raw);
    if (!b) continue;
    const name = typeof b.name === "string" ? b.name : "site";
    const id = uniqueId(typeof b.description === "string" ? b.description : name, usedSites);
    const category = typeof b.category === "string" ? b.category : "";
    const defaultState =
      asRecord(b.defaultState) ?? ({} as Record<string, Scalar>);
    const phases = Array.isArray(b.phases)
      ? b.phases.filter((p): p is string => typeof p === "string")
      : [];
    sites.push({
      id,
      name,
      tags: category ? [toKebabId(category)] : [],
      phases,
      state: defaultState as Record<string, Scalar>,
      custom: {},
    });
    const handler = asRecord(b.recipeHandler);
    const cats = Array.isArray(handler?.baseRecipeCategories)
      ? handler.baseRecipeCategories
      : [];
    for (const cat of cats) {
      if (typeof cat === "string") categoryToSite.set(cat, id);
    }
  }

  const recipes = Array.isArray(rec.recipes) ? rec.recipes : [];
  for (const raw of recipes) {
    const recipe = asRecord(raw);
    if (!recipe) continue;
    const name = typeof recipe.name === "string" ? recipe.name : "process";
    const id = uniqueId(
      typeof recipe.description === "string" ? recipe.description : name,
      usedProcesses,
    );
    const category = typeof recipe.category === "string" ? recipe.category : "";
    const requiredIn = Array.isArray(recipe.ingredientslist)
      ? recipe.ingredientslist
          .map((io) => ioFromJava(io))
          .filter((io): io is Io => io !== null)
      : [];
    const outputs = Array.isArray(recipe.outputslist)
      ? recipe.outputslist
          .map((io) => ioFromJava(io))
          .filter((io): io is Io => io !== null)
      : [];
    for (const io of [...requiredIn, ...outputs]) {
      if (usedStocks.has(io.stock)) continue;
      usedStocks.add(io.stock);
      stocks.push({ id: io.stock, name: io.stock, tags: [], custom: {} });
    }
    const durationExpr =
      typeof recipe.durationExpr === "string" ? recipe.durationExpr : undefined;
    const duration =
      durationExpr ??
      (typeof recipe.duration === "number" ? recipe.duration : undefined);
    processes.push({
      id,
      name,
      tags: category ? [toKebabId(category)] : [],
      sites: (() => {
        const siteId = categoryToSite.get(category);
        return siteId ? [siteId] : [];
      })(),
      anySite: false,
      requiredIn,
      optionalIn: [],
      outputs,
      duration,
      conditions: [],
      effects: [],
      custom: {},
    });
  }

  return emptyDocument({
    gameId: meta.gameId ?? "java-import",
    name: meta.name ?? "Java import",
    stocks,
    sites,
    processes,
  });
}
