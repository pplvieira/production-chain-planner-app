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
  type Worker,
  workerSchema,
} from "@/domain/schemas";
import {
  createImportReport,
  type ImportReport,
  type ImportReportDataType,
} from "@/features/import-export/importReport";
import { detectJsonFormat } from "@/features/import-export/jsonFormatVersion";
import {
  ensureUniqueId,
  nameToKebabId,
  resolveImportedEntityId,
} from "@/lib/entityId";

export type ImportResult<T> =
  | { ok: true; data: T; report: ImportReport }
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

function collectUnique(values: Iterable<string>): string[] {
  return [...new Set([...values].filter(Boolean))];
}

function scanEntityIdentityLegacy(raw: unknown): string[] {
  const r = asRecord(raw) ?? {};
  if (typeof r.idLinkedToName !== "boolean" && typeof r.id === "string") {
    return ["idLinkedToName inferred from id"];
  }
  return [];
}

function scanSnakeCaseLegacy(
  raw: unknown,
  pairs: [string, string][],
): string[] {
  const r = asRecord(raw) ?? {};
  return pairs
    .filter(([snake, camel]) => snake in r && !(camel in r))
    .map(([snake, camel]) => `${snake} → ${camel}`);
}

function scanMissingFields(raw: unknown, fields: string[]): string[] {
  const r = asRecord(raw) ?? {};
  return fields.filter(
    (field) => !(field in r) || r[field] === undefined || r[field] === "",
  );
}

function buildReportFromRecords(
  dataType: ImportReportDataType,
  data: unknown,
  recordsRead: number,
  recordsImported: number,
  rawRecords: unknown[],
  scanRecord: (raw: unknown) => { defaults: string[]; legacy: string[] },
  label?: string,
): ImportReport {
  const format = detectJsonFormat(data);
  const allDefaults: string[] = [];
  const allLegacy: string[] = [];
  for (const raw of rawRecords) {
    const { defaults, legacy } = scanRecord(raw);
    allDefaults.push(...defaults);
    allLegacy.push(...legacy);
  }
  return createImportReport({
    dataType,
    label,
    formatVersion: format.formatVersion,
    envelope: format.envelope,
    recordsRead,
    recordsImported,
    defaultsApplied: collectUnique(allDefaults),
    legacyUpgrades: collectUnique(allLegacy),
  });
}

export function parseCategoryImport(
  data: unknown,
  label = "Categories",
): ImportResult<string[]> {
  let list: unknown = data;
  if (asRecord(data)) {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.categories)) {
      list = record.categories;
    }
  }
  const parsed = categoryListSchema.safeParse(list);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Invalid category JSON. Expected a JSON array of strings.",
      details: formatZodError(parsed.error),
    };
  }
  const categories = parsed.data.map((s) => s.trim()).filter(Boolean);
  const rawList = Array.isArray(list) ? list : [];
  return {
    ok: true,
    data: categories,
    report: buildReportFromRecords(
      "category-list",
      data,
      rawList.length,
      categories.length,
      rawList,
      () => ({ defaults: [], legacy: [] }),
      label,
    ),
  };
}

function resolveIdentity(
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
  return resolveImportedEntityId(r.id, name, usedIds);
}

function normalizeItem(raw: unknown, index: number, usedIds: Set<string>): Item {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = resolveIdentity(r, usedIds);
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

  const usedIds = new Set<string>();
  const items = itemsRaw.map((raw, index) => normalizeItem(raw, index, usedIds));
  const customFieldDefs = defsRaw
    .map((d) => customFieldDefSchema.safeParse(d))
    .filter((r) => r.success)
    .map((r) => r.data);

  const validated = items.map((item, i) => {
    const parsed = itemSchema.safeParse(item);
    if (parsed.success) return parsed.data;
    return normalizeItem(itemsRaw[i], i, usedIds);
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

  return {
    ok: true,
    data: { items: finalItems, customFieldDefs },
    report: buildReportFromRecords(
      "items",
      data,
      itemsRaw.length,
      finalItems.length,
      itemsRaw,
      (raw) => ({
        defaults: scanMissingFields(raw, [
          "ticker",
          "description",
          "category",
          "volume",
          "weight",
          "durable",
          "spoilDays",
          "liquid",
          "customFields",
          "idLinkedToName",
        ]),
        legacy: scanEntityIdentityLegacy(raw),
      }),
    ),
  };
}

function normalizeLaborEntries(list: unknown) {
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

function normalizeBuilding(
  raw: unknown,
  index: number,
  usedIds: Set<string>,
): Building {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = resolveIdentity(r, usedIds);
  const buildingCost = asArray(r.buildingCost).map((c) => {
    const entry = asRecord(c) ?? {};
    return {
      itemId: asString(entry.itemId),
      amount: Math.max(1, Math.floor(asNumber(entry.amount, 1))),
    };
  });
  const constructionLabor = normalizeLaborEntries(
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
    recipesEnabled: asArray(r.recipesEnabled).map(String),
    craftingSpeed: Math.max(0.001, asNumber(r.craftingSpeed, 1)),
    workerLimit: Math.max(0, Math.floor(asNumber(r.workerLimit ?? r.worker_limit, 0))),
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
  const usedIds = new Set<string>();
  for (let i = 0; i < buildingsRaw.length; i++) {
    const normalized = normalizeBuilding(buildingsRaw[i], i, usedIds);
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

  return {
    ok: true,
    data: { buildings },
    report: buildReportFromRecords(
      "buildings",
      data,
      buildingsRaw.length,
      buildings.length,
      buildingsRaw,
      (raw) => ({
        defaults: scanMissingFields(raw, [
          "ticker",
          "description",
          "category",
          "buildingCost",
          "constructionLabor",
          "recipesEnabled",
          "craftingSpeed",
          "workerLimit",
          "storageWeight",
          "storageVolume",
          "idLinkedToName",
        ]),
        legacy: [
          ...scanEntityIdentityLegacy(raw),
          ...scanSnakeCaseLegacy(raw, [
            ["construction_labor", "constructionLabor"],
            ["worker_limit", "workerLimit"],
          ]),
        ],
      }),
    ),
  };
}

function normalizeRecipe(raw: unknown, usedIds: Set<string>): Recipe {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = resolveIdentity(r, usedIds);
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

  const laborRequirements = normalizeLaborEntries(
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

function normalizeWorkerLaborEntries(list: unknown) {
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

function normalizeWorker(raw: unknown, usedIds: Set<string>): Worker {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = resolveIdentity(r, usedIds);
  const laborCategories = normalizeWorkerLaborEntries(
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

export function parseWorkersImport(
  data: unknown,
): ImportResult<{ workers: Worker[] }> {
  let workersRaw: unknown[] = [];
  if (Array.isArray(data)) {
    workersRaw = data;
  } else {
    const record = asRecord(data);
    if (!record || !Array.isArray(record.workers)) {
      return {
        ok: false,
        message: "Invalid workers JSON. Expected { workers: [...] } or a bare array.",
      };
    }
    workersRaw = record.workers;
  }

  const workers: Worker[] = [];
  const usedIds = new Set<string>();
  for (let i = 0; i < workersRaw.length; i++) {
    const normalized = normalizeWorker(workersRaw[i], usedIds);
    const parsed = workerSchema.safeParse(normalized);
    if (!parsed.success) {
      return {
        ok: false,
        message: `Invalid worker at index ${i}.`,
        details: formatZodError(parsed.error),
      };
    }
    workers.push(parsed.data);
  }

  return {
    ok: true,
    data: { workers },
    report: buildReportFromRecords(
      "workers",
      data,
      workersRaw.length,
      workers.length,
      workersRaw,
      (raw) => {
        const r = asRecord(raw) ?? {};
        const labor = r.laborCategories ?? r.labor_categories;
        const legacy: string[] = [
          ...scanEntityIdentityLegacy(raw),
          ...scanSnakeCaseLegacy(raw, [
            ["labor_categories", "laborCategories"],
            ["daily_upkeep", "dailyUpkeep"],
          ]),
        ];
        if (Array.isArray(labor)) {
          for (const entry of labor) {
            const e = asRecord(entry);
            if (e && "amount" in e && !("proficiency" in e)) {
              legacy.push("laborCategories.amount → proficiency");
              break;
            }
          }
        }
        return {
          defaults: scanMissingFields(raw, [
            "description",
            "workingHours",
            "sleepingHours",
            "walkingSpeed",
            "cargoHold",
            "laborCategories",
            "dailyUpkeep",
            "idLinkedToName",
          ]),
          legacy,
        };
      },
    ),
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
  const usedIds = new Set<string>();
  for (let i = 0; i < recipesRaw.length; i++) {
    const normalized = normalizeRecipe(recipesRaw[i], usedIds);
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

  return {
    ok: true,
    data: { recipes },
    report: buildReportFromRecords(
      "recipes",
      data,
      recipesRaw.length,
      recipes.length,
      recipesRaw,
      (raw) => ({
        defaults: scanMissingFields(raw, [
          "description",
          "category",
          "duration",
          "ingredients",
          "outputs",
          "laborRequirements",
          "idLinkedToName",
        ]),
        legacy: [
          ...scanEntityIdentityLegacy(raw),
          ...scanSnakeCaseLegacy(raw, [
            ["labor_requirements", "laborRequirements"],
          ]),
        ],
      }),
    ),
  };
}

function normalizeEntity(raw: unknown, usedIds: Set<string>): Entity {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = resolveIdentity(r, usedIds);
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

  const usedIds = new Set<string>();
  const entities = entitiesRaw.map((raw) => normalizeEntity(raw, usedIds));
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

  return {
    ok: true,
    data: { entities: finalEntities, entityComponentDefs },
    report: buildReportFromRecords(
      "entities",
      data,
      entitiesRaw.length,
      finalEntities.length,
      entitiesRaw,
      (raw) => ({
        defaults: scanMissingFields(raw, [
          "description",
          "category",
          "volume",
          "weight",
          "componentValues",
          "idLinkedToName",
        ]),
        legacy: scanEntityIdentityLegacy(raw),
      }),
    ),
  };
}

function normalizeAdvancedRecipe(
  raw: unknown,
  usedIds: Set<string>,
): AdvancedRecipe {
  const r = asRecord(raw) ?? {};
  const name = asString(r.name);
  const { id, idLinkedToName } = resolveIdentity(r, usedIds);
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

  const fixedLabor = normalizeLaborEntries(
    r.fixedLabor ?? r.fixed_labor ?? r.laborRequirements ?? r.labor_requirements,
  );
  const perTargetLabor = normalizeLaborEntries(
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
  const usedIds = new Set<string>();
  for (let i = 0; i < recipesRaw.length; i++) {
    const normalized = normalizeAdvancedRecipe(recipesRaw[i], usedIds);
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

  return {
    ok: true,
    data: { advancedRecipes },
    report: buildReportFromRecords(
      "advanced-recipes",
      data,
      recipesRaw.length,
      advancedRecipes.length,
      recipesRaw,
      (raw) => ({
        defaults: scanMissingFields(raw, [
          "description",
          "category",
          "targetFilter",
          "fixedCosts",
          "fixedDuration",
          "perTargetCosts",
          "perTargetDuration",
          "fixedYields",
          "perTargetYields",
          "perTargetMutations",
          "fixedLabor",
          "perTargetLabor",
          "idLinkedToName",
        ]),
        legacy: [
          ...scanEntityIdentityLegacy(raw),
          ...scanSnakeCaseLegacy(raw, [
            ["fixed_labor", "fixedLabor"],
            ["per_target_labor", "perTargetLabor"],
            ["labor_requirements", "fixedLabor"],
          ]),
        ],
      }),
    ),
  };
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

  return {
    ok: true,
    data: defs,
    report: buildReportFromRecords(
      "entity-components",
      data,
      list.length,
      defs.length,
      list,
      (raw) => ({
        defaults: scanMissingFields(raw, ["type", "defaultValue", "min", "max"]),
        legacy: [],
      }),
    ),
  };
}
