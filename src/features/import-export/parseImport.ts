import type { ZodError } from "zod";
import {
  advancedRecipeSchema,
  categoryListSchema,
  customFieldDefSchema,
  entityComponentDefSchema,
  entitySchema,
  itemSchema,
  buildingSchema,
  recipeSchema,
  normalizeTicker,
  type AdvancedRecipe,
  type Building,
  type CustomFieldDef,
  type Entity,
  type EntityComponentDef,
  type Item,
  type Recipe,
} from "@/domain/schemas";
import { generateId } from "@/lib/utils";

export type ImportResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; details?: string };

function formatZodError(error: ZodError): string {
  return error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join("; ");
}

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

export function parseCategoryImport(data: unknown): ImportResult<string[]> {
  let list: unknown = data;
  if (asRecord(data) && Array.isArray((data as Record<string, unknown>).categories)) {
    list = (data as Record<string, unknown>).categories;
  }
  const parsed = categoryListSchema.safeParse(list);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Invalid category JSON. Expected a JSON array of strings.",
      details: formatZodError(parsed.error),
    };
  }
  return { ok: true, data: parsed.data.map((s) => s.trim()).filter(Boolean) };
}

function normalizeItem(raw: unknown, index: number): Item {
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

export function parseItemsImport(
  data: unknown,
): ImportResult<{ items: Item[]; customFieldDefs: CustomFieldDef[] }> {
  let itemsRaw: unknown[] = [];
  let defsRaw: unknown[] = [];

  if (Array.isArray(data)) {
    itemsRaw = data;
  } else {
    const record = asRecord(data);
    if (!record) {
      return {
        ok: false,
        message: "Invalid items JSON. Expected { items: [...] } or a bare array.",
      };
    }
    itemsRaw = asArray(record.items);
    defsRaw = asArray(record.customFieldDefs);
  }

  const items = itemsRaw.map(normalizeItem);
  const customFieldDefs = defsRaw
    .map((d) => customFieldDefSchema.safeParse(d))
    .filter((r) => r.success)
    .map((r) => r.data);

  const validated = items.map((item, i) => {
    const parsed = itemSchema.safeParse(item);
    if (parsed.success) return parsed.data;
    return normalizeItem(itemsRaw[i], i);
  });

  const finalItems: Item[] = [];
  for (let i = 0; i < validated.length; i++) {
    const parsed = itemSchema.safeParse(validated[i]);
    if (parsed.success) {
      finalItems.push(parsed.data);
    } else {
      return {
        ok: false,
        message: `Invalid item at index ${i}.`,
        details: formatZodError(parsed.error),
      };
    }
  }

  return { ok: true, data: { items: finalItems, customFieldDefs } };
}

function normalizeBuilding(raw: unknown, index: number): Building {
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
    recipesEnabled: asArray(r.recipesEnabled).map(String),
    craftingSpeed: Math.max(0.001, asNumber(r.craftingSpeed, 1)),
    workforce:
      workforce.length > 0 ? workforce : [{ workerCategory: "", amount: 1 }],
    storageWeight: Math.max(0, asNumber(r.storageWeight)),
    storageVolume: Math.max(0, asNumber(r.storageVolume)),
  };
}

export function parseBuildingsImport(
  data: unknown,
): ImportResult<{ buildings: Building[] }> {
  let buildingsRaw: unknown[] = [];
  if (Array.isArray(data)) {
    buildingsRaw = data;
  } else {
    const record = asRecord(data);
    if (!record || !Array.isArray(record.buildings)) {
      return {
        ok: false,
        message: "Invalid buildings JSON. Expected { buildings: [...] } or a bare array.",
      };
    }
    buildingsRaw = record.buildings;
  }

  const buildings: Building[] = [];
  for (let i = 0; i < buildingsRaw.length; i++) {
    const normalized = normalizeBuilding(buildingsRaw[i], i);
    const parsed = buildingSchema.safeParse(normalized);
    if (!parsed.success) {
      return {
        ok: false,
        message: `Invalid building at index ${i}.`,
        details: formatZodError(parsed.error),
      };
    }
    buildings.push(parsed.data);
  }

  return { ok: true, data: { buildings } };
}

function normalizeRecipe(raw: unknown): Recipe {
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

export function parseRecipesImport(
  data: unknown,
): ImportResult<{ recipes: Recipe[] }> {
  let recipesRaw: unknown[] = [];
  if (Array.isArray(data)) {
    recipesRaw = data;
  } else {
    const record = asRecord(data);
    if (!record || !Array.isArray(record.recipes)) {
      return {
        ok: false,
        message: "Invalid recipes JSON. Expected { recipes: [...] } or a bare array.",
      };
    }
    recipesRaw = record.recipes;
  }

  const recipes: Recipe[] = [];
  for (let i = 0; i < recipesRaw.length; i++) {
    const normalized = normalizeRecipe(recipesRaw[i]);
    const parsed = recipeSchema.safeParse(normalized);
    if (!parsed.success) {
      return {
        ok: false,
        message: `Invalid recipe at index ${i}.`,
        details: formatZodError(parsed.error),
      };
    }
    recipes.push(parsed.data);
  }

  return { ok: true, data: { recipes } };
}

function normalizeEntity(raw: unknown): Entity {
  const r = asRecord(raw) ?? {};
  const componentValues =
    r.componentValues && typeof r.componentValues === "object"
      ? (r.componentValues as Entity["componentValues"])
      : {};
  return {
    id: asString(r.id, generateId()),
    name: asString(r.name),
    description: asString(r.description),
    category: asString(r.category),
    volume: Math.max(0, asNumber(r.volume)),
    weight: Math.max(0, asNumber(r.weight)),
    componentValues,
  };
}

export function parseEntitiesImport(
  data: unknown,
): ImportResult<{
  entities: Entity[];
  entityComponentDefs: EntityComponentDef[];
}> {
  let entitiesRaw: unknown[] = [];
  let defsRaw: unknown[] = [];

  if (Array.isArray(data)) {
    entitiesRaw = data;
  } else {
    const record = asRecord(data);
    if (!record) {
      return {
        ok: false,
        message:
          "Invalid entities JSON. Expected { entities: [...] } or a bare array.",
      };
    }
    entitiesRaw = asArray(record.entities);
    defsRaw = asArray(record.entityComponentDefs);
  }

  const entities = entitiesRaw.map(normalizeEntity);
  const entityComponentDefs = defsRaw
    .map((d) => entityComponentDefSchema.safeParse(d))
    .filter((r) => r.success)
    .map((r) => r.data);

  const finalEntities: Entity[] = [];
  for (let i = 0; i < entities.length; i++) {
    const parsed = entitySchema.safeParse(entities[i]);
    if (!parsed.success) {
      return {
        ok: false,
        message: `Invalid entity at index ${i}.`,
        details: formatZodError(parsed.error),
      };
    }
    finalEntities.push(parsed.data);
  }

  return { ok: true, data: { entities: finalEntities, entityComponentDefs } };
}

function normalizeAdvancedRecipe(raw: unknown): AdvancedRecipe {
  const r = asRecord(raw) ?? {};
  const targetFilterRaw = asRecord(r.targetFilter) ?? {};
  const conditions = asArray(targetFilterRaw.conditions).map((c) => {
    const entry = asRecord(c) ?? {};
    const value = entry.value;
    return {
      component: asString(entry.component),
      operator: asString(entry.operator, "=="),
      value:
        typeof value === "boolean"
          ? value
          : asNumber(value),
    };
  });

  const mapCosts = (list: unknown) =>
    asArray(list).map((c) => {
      const entry = asRecord(c) ?? {};
      return {
        itemId: asString(entry.itemId),
        amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
      };
    });

  const mapYields = (list: unknown) =>
    asArray(list).map((y) => {
      const entry = asRecord(y) ?? {};
      return {
        itemId: asString(entry.itemId),
        amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
        probability: Math.min(1, Math.max(0, asNumber(entry.probability, 1))),
      };
    });

  const perTargetMutations = asArray(r.perTargetMutations).map((m) => {
    const entry = asRecord(m) ?? {};
    const value = entry.value;
    return {
      component: asString(entry.component),
      action: asString(entry.action, "set") as AdvancedRecipe["perTargetMutations"][number]["action"],
      value:
        typeof value === "boolean"
          ? value
          : asNumber(value),
    };
  });

  return {
    id: asString(r.id, generateId()),
    name: asString(r.name),
    description: asString(r.description),
    category: asString(r.category),
    targetFilter: {
      requireEntity: asString(targetFilterRaw.requireEntity),
      conditions,
      maxTargets: Math.max(1, Math.floor(asNumber(targetFilterRaw.maxTargets, 1))),
    },
    fixedCosts: mapCosts(r.fixedCosts),
    fixedDuration: Math.max(0, asNumber(r.fixedDuration)),
    perTargetCosts: mapCosts(r.perTargetCosts),
    perTargetDuration: Math.max(0, asNumber(r.perTargetDuration)),
    fixedYields: mapYields(r.fixedYields),
    perTargetYields: mapYields(r.perTargetYields),
    perTargetMutations,
  };
}

export function parseAdvancedRecipesImport(
  data: unknown,
): ImportResult<{ advancedRecipes: AdvancedRecipe[] }> {
  let recipesRaw: unknown[] = [];
  if (Array.isArray(data)) {
    recipesRaw = data;
  } else {
    const record = asRecord(data);
    if (!record || !Array.isArray(record.advancedRecipes)) {
      return {
        ok: false,
        message:
          "Invalid advanced recipes JSON. Expected { advancedRecipes: [...] } or a bare array.",
      };
    }
    recipesRaw = record.advancedRecipes;
  }

  const advancedRecipes: AdvancedRecipe[] = [];
  for (let i = 0; i < recipesRaw.length; i++) {
    const normalized = normalizeAdvancedRecipe(recipesRaw[i]);
    const parsed = advancedRecipeSchema.safeParse(normalized);
    if (!parsed.success) {
      return {
        ok: false,
        message: `Invalid advanced recipe at index ${i}.`,
        details: formatZodError(parsed.error),
      };
    }
    advancedRecipes.push(parsed.data);
  }

  return { ok: true, data: { advancedRecipes } };
}

export function parseEntityComponentDefsImport(
  data: unknown,
): ImportResult<EntityComponentDef[]> {
  let list: unknown = data;
  if (asRecord(data) && Array.isArray((data as Record<string, unknown>).entityComponentDefs)) {
    list = (data as Record<string, unknown>).entityComponentDefs;
  }
  if (!Array.isArray(list)) {
    return {
      ok: false,
      message:
        "Invalid entity components JSON. Expected an array or { entityComponentDefs: [...] }.",
    };
  }

  const defs: EntityComponentDef[] = [];
  for (let i = 0; i < list.length; i++) {
    const parsed = entityComponentDefSchema.safeParse(list[i]);
    if (!parsed.success) {
      return {
        ok: false,
        message: `Invalid entity component at index ${i}.`,
        details: formatZodError(parsed.error),
      };
    }
    defs.push(parsed.data);
  }

  return { ok: true, data: defs };
}
