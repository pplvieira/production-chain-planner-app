import {
  appStateSchema,
  createInitialState,
  customFieldDefSchema,
  entityComponentDefSchema,
  normalizeTicker,
  type AdvancedRecipe,
  type AppState,
  type Building,
  type CustomFieldDef,
  type Entity,
  type EntityComponentDef,
  type Item,
  type Recipe,
  type Worker,
} from "@/domain/schemas";
import {
  ensureUniqueId,
  inferIdLinkedToName,
  nameToKebabId,
  resolveImportedEntityId,
} from "@/lib/entityId";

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

function migrateIdentity(
  r: Record<string, unknown>,
  usedIds: Set<string>,
): { id: string; idLinkedToName: boolean } {
  const name = asString(r.name);
  if (typeof r.idLinkedToName === "boolean") {
    const id = ensureUniqueId(
      asString(r.id) || nameToKebabId(name),
      usedIds,
    );
    usedIds.add(id);
    return { id, idLinkedToName: r.idLinkedToName };
  }
  const existingId = asString(r.id);
  if (existingId) {
    const id = ensureUniqueId(existingId, usedIds);
    usedIds.add(id);
    return { id, idLinkedToName: inferIdLinkedToName(id, name) };
  }
  return resolveImportedEntityId(undefined, name, usedIds);
}

function migrateItem(raw: unknown, index: number, usedIds: Set<string>): Item {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = migrateIdentity(r, usedIds);
  return {
    id,
    name,
    idLinkedToName,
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

function migrateLaborEntries(list: unknown) {
  return asArray(list).map((entry) => {
    const e = asRecord(entry) ?? {};
    const laborCategory = asString(
      e.laborCategory ?? e.workerCategory,
    );
    const amount = asNumber(e.amount, 1);
    return {
      laborCategory,
      amount: amount > 0 ? amount : 1,
    };
  });
}

function migrateBuilding(
  raw: unknown,
  index: number,
  usedIds: Set<string>,
): Building {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = migrateIdentity(r, usedIds);
  const buildingCost = asArray(r.buildingCost).map((c) => {
    const entry = asRecord(c) ?? {};
    return {
      itemId: asString(entry.itemId),
      amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
    };
  });
  const constructionLabor = migrateLaborEntries(
    r.constructionLabor ?? r.construction_labor,
  );

  return {
    id,
    name,
    idLinkedToName,
    ticker: normalizeTicker(r.ticker, `B${String(index).padStart(2, "0")}`),
    description: asString(r.description),
    category: asString(r.category),
    buildingCost: buildingCost.length > 0 ? buildingCost : [{ itemId: "", amount: 1 }],
    constructionLabor,
    recipesEnabled: asArray(r.recipesEnabled).map((v) => String(v)),
    craftingSpeed: Math.max(0.001, asNumber(r.craftingSpeed, 1)),
    workerLimit: Math.max(0, Math.floor(asNumber(r.workerLimit ?? r.worker_limit, 0))),
    storageWeight: Math.max(0, asNumber(r.storageWeight)),
    storageVolume: Math.max(0, asNumber(r.storageVolume)),
  };
}

function migrateRecipe(raw: unknown, usedIds: Set<string>): Recipe {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = migrateIdentity(r, usedIds);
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

  const laborRequirements = migrateLaborEntries(
    r.laborRequirements ?? r.labor_requirements,
  );

  return {
    id,
    name,
    idLinkedToName,
    description: asString(r.description),
    category: asString(r.category),
    duration: Math.max(0, asNumber(r.duration)),
    ingredients:
      ingredients.length > 0 ? ingredients : [{ itemId: "", amount: 1 }],
    outputs: outputs.length > 0 ? outputs : [{ itemId: "", amount: 1, probability: 1 }],
    laborRequirements,
  };
}

function migrateWorkerLaborEntries(list: unknown) {
  return asArray(list).map((entry) => {
    const e = asRecord(entry) ?? {};
    const laborCategory = asString(
      e.laborCategory ?? e.workerCategory,
    );
    const proficiency = asNumber(e.proficiency ?? e.amount, 1);
    return {
      laborCategory,
      proficiency: proficiency > 0 ? proficiency : 1,
    };
  });
}

function migrateWorker(raw: unknown, usedIds: Set<string>): Worker {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = migrateIdentity(r, usedIds);
  const laborCategories = migrateWorkerLaborEntries(
    r.laborCategories ?? r.labor_categories,
  );
  const dailyUpkeep = asArray(r.dailyUpkeep ?? r.daily_upkeep).map((u) => {
    const entry = asRecord(u) ?? {};
    return {
      itemId: asString(entry.itemId),
      amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
    };
  });

  return {
    id,
    name,
    idLinkedToName,
    description: asString(r.description),
    workingHours: Math.max(0.001, asNumber(r.workingHours, 8)),
    sleepingHours: Math.max(0.001, asNumber(r.sleepingHours, 8)),
    walkingSpeed: Math.max(0.001, asNumber(r.walkingSpeed, 5)),
    cargoHold: Math.max(0, asNumber(r.cargoHold, 30)),
    laborCategories,
    dailyUpkeep,
  };
}

function migrateCustomFieldDef(raw: unknown): CustomFieldDef | null {
  const parsed = customFieldDefSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function migrateEntityComponentDef(raw: unknown): EntityComponentDef | null {
  const parsed = entityComponentDefSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function migrateEntity(raw: unknown, usedIds: Set<string>): Entity {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = migrateIdentity(r, usedIds);
  const componentValues =
    r.componentValues && typeof r.componentValues === "object"
      ? (r.componentValues as Entity["componentValues"])
      : {};
  return {
    id,
    name,
    idLinkedToName,
    description: asString(r.description),
    category: asString(r.category),
    volume: Math.max(0, asNumber(r.volume)),
    weight: Math.max(0, asNumber(r.weight)),
    componentValues,
  };
}

function migrateAdvancedRecipe(
  raw: unknown,
  usedIds: Set<string>,
): AdvancedRecipe {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = migrateIdentity(r, usedIds);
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
          : Math.max(0, asNumber(value)),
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

  const fixedLabor = migrateLaborEntries(
    r.fixedLabor ?? r.fixed_labor ?? r.laborRequirements ?? r.labor_requirements,
  );
  const perTargetLabor = migrateLaborEntries(
    r.perTargetLabor ?? r.per_target_labor,
  );

  return {
    id,
    name,
    idLinkedToName,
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
    fixedLabor,
    perTargetLabor,
  };
}

export function migrateState(raw: unknown): AppState | null {
  const base = createInitialState();
  const record = asRecord(raw);
  if (!record) return null;

  const categories = asRecord(record.categories);
  const itemUsedIds = new Set<string>();
  const buildingUsedIds = new Set<string>();
  const recipeUsedIds = new Set<string>();
  const workerUsedIds = new Set<string>();
  const entityUsedIds = new Set<string>();
  const advancedRecipeUsedIds = new Set<string>();

  const items = asArray(record.items).map((raw, index) =>
    migrateItem(raw, index, itemUsedIds),
  );
  const buildings = asArray(record.buildings).map((raw, index) =>
    migrateBuilding(raw, index, buildingUsedIds),
  );
  const recipes = asArray(record.recipes).map((raw) =>
    migrateRecipe(raw, recipeUsedIds),
  );
  const customFieldDefs = asArray(record.customFieldDefs)
    .map(migrateCustomFieldDef)
    .filter((d): d is CustomFieldDef => d !== null);
  const entityComponentDefs = asArray(record.entityComponentDefs)
    .map(migrateEntityComponentDef)
    .filter((d): d is EntityComponentDef => d !== null);
  const entities = asArray(record.entities).map((raw) =>
    migrateEntity(raw, entityUsedIds),
  );
  const workers = asArray(record.workers).map((raw) =>
    migrateWorker(raw, workerUsedIds),
  );
  const advancedRecipes = asArray(record.advancedRecipes).map((raw) =>
    migrateAdvancedRecipe(raw, advancedRecipeUsedIds),
  );

  const laborCategories = categories
    ? asArray(categories.labor ?? categories.workers).map(String)
    : base.categories.labor;

  const migrated: AppState = {
    version: 1,
    categories: {
      items: categories ? asArray(categories.items).map(String) : base.categories.items,
      labor: laborCategories,
      buildings: categories
        ? asArray(categories.buildings).map(String)
        : base.categories.buildings,
      recipes: categories
        ? asArray(categories.recipes).map(String)
        : base.categories.recipes,
      entities: categories
        ? asArray(categories.entities).map(String)
        : base.categories.entities,
    },
    customFieldDefs,
    entityComponentDefs,
    items,
    buildings,
    recipes,
    workers,
    entities,
    advancedRecipes,
  };

  const parsed = appStateSchema.safeParse(migrated);
  return parsed.success ? parsed.data : migrated;
}
