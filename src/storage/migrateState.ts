import {
  appStateSchema,
  createInitialState,
  customFieldDefSchema,
  normalizeTicker,
  type AppState,
  type Building,
  type CustomFieldDef,
  type Item,
  type Recipe,
} from "@/domain/schemas";
import { generateId } from "@/lib/utils";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asBool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function migrateItem(raw: unknown, index: number): Item {
  const r = asRecord(raw) ?? {};
  return {
    id: asString(r.id, generateId()),
    name: asString(r.name),
    ticker: normalizeTicker(r.ticker, `I${String(index).padStart(2, "0")}`),
    description: asString(r.description),
    category: asString(r.category),
    volume: Math.max(0, asNumber(r.volume)),
    weight: Math.max(0, asNumber(r.weight)),
    durable: asBool(r.durable),
    spoilDays: Math.max(0, asNumber(r.spoilDays)),
    liquid: asBool(r.liquid),
    customFields:
      r.customFields && typeof r.customFields === "object"
        ? (r.customFields as Item["customFields"])
        : {},
  };
}

function migrateBuilding(raw: unknown, index: number): Building {
  const r = asRecord(raw) ?? {};
  const buildingCost = asArray(r.buildingCost).map((c) => {
    const entry = asRecord(c) ?? {};
    return {
      itemId: asString(entry.itemId),
      amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
    };
  });
  const workforce = asArray(r.workforce).map((w) => {
    const entry = asRecord(w) ?? {};
    return {
      workerCategory: asString(entry.workerCategory),
      amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
    };
  });

  return {
    id: asString(r.id, generateId()),
    name: asString(r.name),
    ticker: normalizeTicker(r.ticker, `B${String(index).padStart(2, "0")}`),
    description: asString(r.description),
    category: asString(r.category),
    buildingCost: buildingCost.length > 0 ? buildingCost : [{ itemId: "", amount: 1 }],
    recipesEnabled: asArray(r.recipesEnabled).map((v) => String(v)),
    craftingSpeed: Math.max(0.001, asNumber(r.craftingSpeed, 1)),
    workforce:
      workforce.length > 0 ? workforce : [{ workerCategory: "", amount: 1 }],
    storageWeight: Math.max(0, asNumber(r.storageWeight)),
    storageVolume: Math.max(0, asNumber(r.storageVolume)),
  };
}

function migrateRecipe(raw: unknown): Recipe {
  const r = asRecord(raw) ?? {};
  const ingredients = asArray(r.ingredients).map((ing) => {
    const entry = asRecord(ing) ?? {};
    return {
      itemId: asString(entry.itemId),
      amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
    };
  });
  const outputs = asArray(r.outputs).map((out) => {
    const entry = asRecord(out) ?? {};
    return {
      itemId: asString(entry.itemId),
      amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
      probability: Math.min(1, Math.max(0, asNumber(entry.probability, 1))),
    };
  });

  return {
    id: asString(r.id, generateId()),
    name: asString(r.name),
    description: asString(r.description),
    category: asString(r.category),
    duration: Math.max(0, asNumber(r.duration)),
    ingredients:
      ingredients.length > 0 ? ingredients : [{ itemId: "", amount: 1 }],
    outputs: outputs.length > 0 ? outputs : [{ itemId: "", amount: 1, probability: 1 }],
  };
}

function migrateCustomFieldDef(raw: unknown): CustomFieldDef | null {
  const parsed = customFieldDefSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function migrateState(raw: unknown): AppState | null {
  const base = createInitialState();
  const record = asRecord(raw);
  if (!record) return null;

  const categories = asRecord(record.categories);
  const items = asArray(record.items).map(migrateItem);
  const buildings = asArray(record.buildings).map(migrateBuilding);
  const recipes = asArray(record.recipes).map(migrateRecipe);
  const customFieldDefs = asArray(record.customFieldDefs)
    .map(migrateCustomFieldDef)
    .filter((d): d is CustomFieldDef => d !== null);

  const migrated: AppState = {
    version: 1,
    categories: {
      items: categories ? asArray(categories.items).map(String) : base.categories.items,
      workers: categories ? asArray(categories.workers).map(String) : base.categories.workers,
      buildings: categories
        ? asArray(categories.buildings).map(String)
        : base.categories.buildings,
      recipes: categories
        ? asArray(categories.recipes).map(String)
        : base.categories.recipes,
    },
    customFieldDefs,
    items,
    buildings,
    recipes,
  };

  const parsed = appStateSchema.safeParse(migrated);
  return parsed.success ? parsed.data : migrated;
}
