import type {
  AdvancedRecipe,
  AppState,
  Building,
  CategoryType,
  CustomFieldDef,
  Entity,
  EntityComponentDef,
  Item,
  Recipe,
  Worker,
} from "@/domain/schemas";
import type { DataTypeKey } from "@/features/import-export/dataTypes";
import {
  mergeDefsByKey,
  mergeUniqueStrings,
} from "@/features/import-export/mergeImportData";

export type ImportFileMode = "replace" | "merge";
export type DuplicatePolicy = "keepExisting" | "keepIncoming";
export type DuplicateMatchField = "id" | "ticker" | "name" | "key";

export type ImportFileResolution = {
  mode: ImportFileMode;
  duplicatePolicy: DuplicatePolicy;
};

export const DEFAULT_IMPORT_RESOLUTION: ImportFileResolution = {
  mode: "merge",
  duplicatePolicy: "keepIncoming",
};

export type DuplicateConflictRow = {
  matchField: DuplicateMatchField;
  matchValue: string;
  existingLabel: string;
  incomingLabel: string;
};

export type ImportConflictAnalysis = {
  existingCount: number;
  incomingCount: number;
  overlapCount: number;
  newCount: number;
  onlyInExistingCount: number;
  duplicates: DuplicateConflictRow[];
};

export type ImportApplyStats = {
  mode: ImportFileMode;
  duplicatePolicy: DuplicatePolicy;
  added: number;
  updated: number;
  removed: number;
  finalCount: number;
};

type NamedWithTicker = { id: string; name: string; ticker?: string };
type NamedEntity = { id: string; name: string };

function normalizeName(value: string): string {
  return value.trim().toLowerCase();
}

function entityLabel(record: NamedWithTicker): string {
  if (record.name.trim()) return record.name.trim();
  if (record.ticker?.trim()) return record.ticker.trim();
  return record.id;
}

function matchFieldBetween(
  existing: NamedWithTicker,
  incoming: NamedWithTicker,
  includeTicker: boolean,
): DuplicateMatchField | null {
  if (existing.id && incoming.id && existing.id === incoming.id) return "id";
  if (
    includeTicker &&
    existing.ticker?.trim() &&
    incoming.ticker?.trim() &&
    existing.ticker === incoming.ticker
  ) {
    return "ticker";
  }
  const existingName = normalizeName(existing.name);
  const incomingName = normalizeName(incoming.name);
  if (existingName && incomingName && existingName === incomingName) {
    return "name";
  }
  return null;
}

function analyzeRecordPairs<T extends NamedWithTicker>(
  existing: T[],
  incoming: T[],
  includeTicker: boolean,
): ImportConflictAnalysis {
  const matchedExisting = new Set<number>();
  const duplicates: DuplicateConflictRow[] = [];

  for (const inc of incoming) {
    let matched = false;
    for (let j = 0; j < existing.length; j++) {
      if (matchedExisting.has(j)) continue;
      const field = matchFieldBetween(existing[j], inc, includeTicker);
      if (!field) continue;
      matchedExisting.add(j);
      matched = true;
      duplicates.push({
        matchField: field,
        matchValue:
          field === "id"
            ? inc.id
            : field === "ticker"
              ? inc.ticker ?? inc.id
              : inc.name.trim() || inc.id,
        existingLabel: entityLabel(existing[j]),
        incomingLabel: entityLabel(inc),
      });
      break;
    }
    if (!matched) {
      // new record
    }
  }

  const overlapCount = duplicates.length;
  const newCount = incoming.length - overlapCount;
  const onlyInExistingCount = existing.length - matchedExisting.size;

  return {
    existingCount: existing.length,
    incomingCount: incoming.length,
    overlapCount,
    newCount,
    onlyInExistingCount,
    duplicates,
  };
}

function analyzeNamedRecordPairs<T extends NamedEntity>(
  existing: T[],
  incoming: T[],
): ImportConflictAnalysis {
  return analyzeRecordPairs(
    existing as NamedWithTicker[],
    incoming as NamedWithTicker[],
    false,
  );
}

function analyzeStringLists(
  existing: string[],
  incoming: string[],
): ImportConflictAnalysis {
  const existingSet = new Set(existing.map((s) => s.trim()).filter(Boolean));
  const incomingTrimmed = incoming.map((s) => s.trim()).filter(Boolean);
  const duplicates: DuplicateConflictRow[] = [];

  for (const value of incomingTrimmed) {
    if (existingSet.has(value)) {
      duplicates.push({
        matchField: "name",
        matchValue: value,
        existingLabel: value,
        incomingLabel: value,
      });
    }
  }

  const overlapCount = duplicates.length;
  return {
    existingCount: existing.length,
    incomingCount: incomingTrimmed.length,
    overlapCount,
    newCount: incomingTrimmed.length - overlapCount,
    onlyInExistingCount: existing.length - overlapCount,
    duplicates,
  };
}

function analyzeDefLists<T extends { key: string }>(
  existing: T[],
  incoming: T[],
): ImportConflictAnalysis {
  const existingByKey = new Map(existing.map((d) => [d.key, d]));
  const duplicates: DuplicateConflictRow[] = [];

  for (const inc of incoming) {
    const ex = existingByKey.get(inc.key);
    if (ex) {
      duplicates.push({
        matchField: "key",
        matchValue: inc.key,
        existingLabel: ex.key,
        incomingLabel: inc.key,
      });
    }
  }

  const overlapCount = duplicates.length;
  return {
    existingCount: existing.length,
    incomingCount: incoming.length,
    overlapCount,
    newCount: incoming.length - overlapCount,
    onlyInExistingCount: existing.length - overlapCount,
    duplicates,
  };
}

function mergeRecordLists<T extends NamedWithTicker>(
  existing: T[],
  incoming: T[],
  includeTicker: boolean,
  resolution: ImportFileResolution,
): { merged: T[]; stats: ImportApplyStats } {
  if (resolution.mode === "replace") {
    return {
      merged: [...incoming],
      stats: {
        mode: "replace",
        duplicatePolicy: resolution.duplicatePolicy,
        added: incoming.length,
        updated: 0,
        removed: existing.length,
        finalCount: incoming.length,
      },
    };
  }

  const analysis = analyzeRecordPairs(existing, incoming, includeTicker);
  const matchedExisting = new Set<number>();
  const matchedIncoming = new Set<number>();

  for (let i = 0; i < incoming.length; i++) {
    for (let j = 0; j < existing.length; j++) {
      if (matchedExisting.has(j)) continue;
      const field = matchFieldBetween(existing[j], incoming[i], includeTicker);
      if (!field) continue;
      matchedExisting.add(j);
      matchedIncoming.add(i);
      break;
    }
  }

  const laterWins = resolution.duplicatePolicy === "keepIncoming";
  const merged: T[] = [];

  if (laterWins) {
    for (let j = 0; j < existing.length; j++) {
      if (!matchedExisting.has(j)) merged.push(existing[j]);
    }
    merged.push(...incoming);
  } else {
    merged.push(...existing);
    for (let i = 0; i < incoming.length; i++) {
      if (!matchedIncoming.has(i)) merged.push(incoming[i]);
    }
  }

  return {
    merged,
    stats: {
      mode: "merge",
      duplicatePolicy: resolution.duplicatePolicy,
      added: analysis.newCount,
      updated: analysis.overlapCount,
      removed: 0,
      finalCount: merged.length,
    },
  };
}

function mergeNamedRecordLists<T extends NamedEntity>(
  existing: T[],
  incoming: T[],
  resolution: ImportFileResolution,
): { merged: T[]; stats: ImportApplyStats } {
  return mergeRecordLists(
    existing as NamedWithTicker[],
    incoming as NamedWithTicker[],
    false,
    resolution,
  ) as { merged: T[]; stats: ImportApplyStats };
}

function mergeStringListsWithResolution(
  existing: string[],
  incoming: string[],
  resolution: ImportFileResolution,
): { merged: string[]; stats: ImportApplyStats } {
  if (resolution.mode === "replace") {
    const trimmed = incoming.map((s) => s.trim()).filter(Boolean);
    return {
      merged: trimmed,
      stats: {
        mode: "replace",
        duplicatePolicy: resolution.duplicatePolicy,
        added: trimmed.length,
        updated: 0,
        removed: existing.length,
        finalCount: trimmed.length,
      },
    };
  }

  const analysis = analyzeStringLists(existing, incoming);
  const laterWins = resolution.duplicatePolicy === "keepIncoming";
  const merged = mergeUniqueStrings(
    laterWins ? [existing, incoming] : [incoming, existing],
    true,
  );

  return {
    merged,
    stats: {
      mode: "merge",
      duplicatePolicy: resolution.duplicatePolicy,
      added: analysis.newCount,
      updated: analysis.overlapCount,
      removed: 0,
      finalCount: merged.length,
    },
  };
}

function mergeDefListsWithResolution<T extends { key: string }>(
  existing: T[],
  incoming: T[],
  resolution: ImportFileResolution,
): { merged: T[]; stats: ImportApplyStats } {
  if (resolution.mode === "replace") {
    return {
      merged: [...incoming],
      stats: {
        mode: "replace",
        duplicatePolicy: resolution.duplicatePolicy,
        added: incoming.length,
        updated: 0,
        removed: existing.length,
        finalCount: incoming.length,
      },
    };
  }

  const analysis = analyzeDefLists(existing, incoming);
  const laterWins = resolution.duplicatePolicy === "keepIncoming";
  const merged = mergeDefsByKey(
    laterWins ? [existing, incoming] : [incoming, existing],
    true,
  );

  return {
    merged,
    stats: {
      mode: "merge",
      duplicatePolicy: resolution.duplicatePolicy,
      added: analysis.newCount,
      updated: analysis.overlapCount,
      removed: 0,
      finalCount: merged.length,
    },
  };
}

const CATEGORY_DATA_TYPE_TO_TYPE: Record<
  | "item-categories"
  | "labor-categories"
  | "building-categories"
  | "recipe-categories"
  | "entity-categories",
  CategoryType
> = {
  "item-categories": "items",
  "labor-categories": "labor",
  "building-categories": "buildings",
  "recipe-categories": "recipes",
  "entity-categories": "entities",
};

export type ParsedImportPayload =
  | { dataType: "item-categories" | "labor-categories" | "building-categories" | "recipe-categories" | "entity-categories"; categories: string[] }
  | { dataType: "entity-components"; entityComponentDefs: EntityComponentDef[] }
  | { dataType: "items"; items: Item[]; customFieldDefs: CustomFieldDef[] }
  | { dataType: "buildings"; buildings: Building[] }
  | { dataType: "recipes"; recipes: Recipe[] }
  | { dataType: "workers"; workers: Worker[] }
  | { dataType: "entities"; entities: Entity[]; entityComponentDefs: EntityComponentDef[] }
  | { dataType: "advanced-recipes"; advancedRecipes: AdvancedRecipe[] };

export function getExistingSlice(
  state: AppState,
  dataType: DataTypeKey,
): unknown {
  switch (dataType) {
    case "item-categories":
      return state.categories.items;
    case "labor-categories":
      return state.categories.labor;
    case "building-categories":
      return state.categories.buildings;
    case "recipe-categories":
      return state.categories.recipes;
    case "entity-categories":
      return state.categories.entities;
    case "entity-components":
      return state.entityComponentDefs;
    case "items":
      return { items: state.items, customFieldDefs: state.customFieldDefs };
    case "buildings":
      return state.buildings;
    case "recipes":
      return state.recipes;
    case "workers":
      return state.workers;
    case "entities":
      return {
        entities: state.entities,
        entityComponentDefs: state.entityComponentDefs,
      };
    case "advanced-recipes":
      return state.advancedRecipes;
  }
}

export function analyzeImportConflicts(
  dataType: DataTypeKey,
  state: AppState,
  payload: ParsedImportPayload,
): ImportConflictAnalysis {
  if (payload.dataType !== dataType) {
    throw new Error("Import payload does not match data type.");
  }

  switch (payload.dataType) {
    case "item-categories":
      return analyzeStringLists(state.categories.items, payload.categories);
    case "labor-categories":
      return analyzeStringLists(state.categories.labor, payload.categories);
    case "building-categories":
      return analyzeStringLists(state.categories.buildings, payload.categories);
    case "recipe-categories":
      return analyzeStringLists(state.categories.recipes, payload.categories);
    case "entity-categories":
      return analyzeStringLists(state.categories.entities, payload.categories);
    case "entity-components":
      return analyzeDefLists(
        state.entityComponentDefs,
        payload.entityComponentDefs,
      );
    case "items":
      return analyzeRecordPairs(state.items, payload.items, true);
    case "buildings":
      return analyzeRecordPairs(state.buildings, payload.buildings, true);
    case "recipes":
      return analyzeNamedRecordPairs(state.recipes, payload.recipes);
    case "workers":
      return analyzeNamedRecordPairs(state.workers, payload.workers);
    case "entities":
      return analyzeNamedRecordPairs(state.entities, payload.entities);
    case "advanced-recipes":
      return analyzeNamedRecordPairs(
        state.advancedRecipes,
        payload.advancedRecipes,
      );
  }
}

export type ImportStatePatch =
  | { kind: "categories"; categoryType: CategoryType; categories: string[] }
  | { kind: "entity-components"; entityComponentDefs: EntityComponentDef[] }
  | { kind: "items"; items: Item[]; customFieldDefs: CustomFieldDef[] }
  | { kind: "buildings"; buildings: Building[] }
  | { kind: "recipes"; recipes: Recipe[] }
  | { kind: "workers"; workers: Worker[] }
  | { kind: "entities"; entities: Entity[]; entityComponentDefs: EntityComponentDef[] }
  | { kind: "advanced-recipes"; advancedRecipes: AdvancedRecipe[] };

export type ApplyImportResult = {
  stats: ImportApplyStats;
  patch: ImportStatePatch;
};

export function applyImportResolution(
  dataType: DataTypeKey,
  state: AppState,
  payload: ParsedImportPayload,
  resolution: ImportFileResolution = DEFAULT_IMPORT_RESOLUTION,
): ApplyImportResult {
  if (payload.dataType !== dataType) {
    throw new Error("Import payload does not match data type.");
  }

  switch (payload.dataType) {
    case "item-categories":
    case "labor-categories":
    case "building-categories":
    case "recipe-categories":
    case "entity-categories": {
      const categoryType = CATEGORY_DATA_TYPE_TO_TYPE[payload.dataType];
      const existing = state.categories[categoryType];
      const { merged, stats } = mergeStringListsWithResolution(
        existing,
        payload.categories,
        resolution,
      );
      return {
        stats,
        patch: { kind: "categories", categoryType, categories: merged },
      };
    }
    case "entity-components": {
      const { merged, stats } = mergeDefListsWithResolution(
        state.entityComponentDefs,
        payload.entityComponentDefs,
        resolution,
      );
      return {
        stats,
        patch: { kind: "entity-components", entityComponentDefs: merged },
      };
    }
    case "items": {
      const { merged, stats } = mergeRecordLists(
        state.items,
        payload.items,
        true,
        resolution,
      );
      const defsMerged = mergeDefsByKey(
        [state.customFieldDefs, payload.customFieldDefs],
        true,
      );
      return {
        stats,
        patch: { kind: "items", items: merged, customFieldDefs: defsMerged },
      };
    }
    case "buildings": {
      const { merged, stats } = mergeRecordLists(
        state.buildings,
        payload.buildings,
        true,
        resolution,
      );
      return { stats, patch: { kind: "buildings", buildings: merged } };
    }
    case "recipes": {
      const { merged, stats } = mergeNamedRecordLists(
        state.recipes,
        payload.recipes,
        resolution,
      );
      return { stats, patch: { kind: "recipes", recipes: merged } };
    }
    case "workers": {
      const { merged, stats } = mergeNamedRecordLists(
        state.workers,
        payload.workers,
        resolution,
      );
      return { stats, patch: { kind: "workers", workers: merged } };
    }
    case "entities": {
      const { merged, stats } = mergeNamedRecordLists(
        state.entities,
        payload.entities,
        resolution,
      );
      const defsMerged = mergeDefsByKey(
        [state.entityComponentDefs, payload.entityComponentDefs],
        true,
      );
      return {
        stats,
        patch: {
          kind: "entities",
          entities: merged,
          entityComponentDefs: defsMerged,
        },
      };
    }
    case "advanced-recipes": {
      const { merged, stats } = mergeNamedRecordLists(
        state.advancedRecipes,
        payload.advancedRecipes,
        resolution,
      );
      return {
        stats,
        patch: { kind: "advanced-recipes", advancedRecipes: merged },
      };
    }
  }
}

export function formatConflictStatsLine(analysis: ImportConflictAnalysis): string {
  return `In app: ${analysis.existingCount} · In file: ${analysis.incomingCount} · Overlap: ${analysis.overlapCount} · New: ${analysis.newCount}${analysis.onlyInExistingCount > 0 ? ` · Only in app: ${analysis.onlyInExistingCount}` : ""}`;
}

export function formatApplyStatsLine(stats: ImportApplyStats): string {
  if (stats.mode === "replace") {
    return `Applied replace: ${stats.finalCount} record(s) (${stats.removed} removed from app)`;
  }
  const parts = [`Applied merge: ${stats.finalCount} total`];
  if (stats.added > 0) parts.push(`+${stats.added} new`);
  if (stats.updated > 0) parts.push(`${stats.updated} updated`);
  return parts.join(", ");
}
