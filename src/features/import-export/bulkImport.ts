import type {
  AdvancedRecipe,
  AppState,
  Building,
  Categories,
  CategoryType,
  CustomFieldDef,
  Entity,
  EntityComponentDef,
  Item,
  Recipe,
  Worker,
} from "@/domain/schemas";
import {
  DATA_TYPE_LABELS,
  type DataTypeKey,
} from "@/features/import-export/dataTypes";
import { detectDataType } from "@/features/import-export/detectDataType";
import {
  type BulkImportFileReport,
  type BulkImportSummaryItem,
  mergeImportReports,
  type ImportReport,
} from "@/features/import-export/importReport";
import { JSON_FORMAT_VERSION_LABELS } from "@/features/import-export/jsonFormatVersion";
import {
  mergeAdvancedRecipes,
  mergeBuildings,
  mergeCustomFieldDefs,
  mergeEntities,
  mergeEntityComponentDefs,
  mergeItems,
  mergeRecipes,
  mergeUniqueStrings,
  mergeWorkers,
} from "@/features/import-export/mergeImportData";
import {
  parseAdvancedRecipesImport,
  parseBuildingsImport,
  parseCategoryImport,
  parseEntitiesImport,
  parseEntityComponentDefsImport,
  parseItemsImport,
  parseRecipesImport,
  parseWorkersImport,
} from "@/features/import-export/parseImport";

export type { BulkImportSummaryItem, BulkImportFileReport } from "@/features/import-export/importReport";

export type BulkImportPreview =
  | {
      ok: true;
      summary: BulkImportSummaryItem[];
      fileReports: BulkImportFileReport[];
      skippedFiles: string[];
      failedFileCount: number;
      totalFilesRead: number;
      allUnchangedFromApp: boolean;
      nextState: Partial<AppState>;
    }
  | {
      ok: false;
      message: string;
      fileReports: BulkImportFileReport[];
      skippedFiles: string[];
      failedFileCount: number;
      totalFilesRead: number;
    };

type BucketFile = {
  filename: string;
  data: unknown;
  recordKeys: string[];
  report: ImportReport;
};

type ParsedBucket = {
  dataType: DataTypeKey;
  files: BucketFile[];
};

const CATEGORY_DATA_TYPE_TO_STORE_KEY: Record<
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

const EMPTY_FILE_REPORT: Omit<
  BulkImportFileReport,
  "filename" | "status" | "message"
> = {
  recordsInFile: 0,
  existingInAppForType: 0,
  overlappingWithApp: 0,
  newRecordsVsApp: 0,
  defaultsApplied: [],
  legacyUpgrades: [],
  supersededInFolder: 0,
  overwritesEarlierInFolder: 0,
  matchesApp: false,
};

function serializeDataTypeSlice(state: AppState, dataType: DataTypeKey): string {
  switch (dataType) {
    case "item-categories":
      return JSON.stringify(state.categories.items);
    case "labor-categories":
      return JSON.stringify(state.categories.labor);
    case "building-categories":
      return JSON.stringify(state.categories.buildings);
    case "recipe-categories":
      return JSON.stringify(state.categories.recipes);
    case "entity-categories":
      return JSON.stringify(state.categories.entities);
    case "entity-components":
      return JSON.stringify(state.entityComponentDefs);
    case "items":
      return JSON.stringify({
        customFieldDefs: state.customFieldDefs,
        items: state.items,
      });
    case "buildings":
      return JSON.stringify(state.buildings);
    case "recipes":
      return JSON.stringify(state.recipes);
    case "workers":
      return JSON.stringify(state.workers);
    case "entities":
      return JSON.stringify({
        entities: state.entities,
        entityComponentDefs: state.entityComponentDefs,
      });
    case "advanced-recipes":
      return JSON.stringify(state.advancedRecipes);
  }
}

function serializeImportedFileSlice(
  dataType: DataTypeKey,
  data: unknown,
): string | null {
  switch (dataType) {
    case "item-categories":
    case "labor-categories":
    case "building-categories":
    case "recipe-categories":
    case "entity-categories": {
      const parsed = parseCategoryImport(data, DATA_TYPE_LABELS[dataType]);
      return parsed.ok ? JSON.stringify(parsed.data) : null;
    }
    case "entity-components": {
      const parsed = parseEntityComponentDefsImport(data);
      return parsed.ok ? JSON.stringify(parsed.data) : null;
    }
    case "items": {
      const parsed = parseItemsImport(data);
      return parsed.ok
        ? JSON.stringify({
            customFieldDefs: parsed.data.customFieldDefs,
            items: parsed.data.items,
          })
        : null;
    }
    case "buildings": {
      const parsed = parseBuildingsImport(data);
      return parsed.ok ? JSON.stringify(parsed.data.buildings) : null;
    }
    case "recipes": {
      const parsed = parseRecipesImport(data);
      return parsed.ok ? JSON.stringify(parsed.data.recipes) : null;
    }
    case "workers": {
      const parsed = parseWorkersImport(data);
      return parsed.ok ? JSON.stringify(parsed.data.workers) : null;
    }
    case "entities": {
      const parsed = parseEntitiesImport(data);
      return parsed.ok
        ? JSON.stringify({
            entities: parsed.data.entities,
            entityComponentDefs: parsed.data.entityComponentDefs,
          })
        : null;
    }
    case "advanced-recipes": {
      const parsed = parseAdvancedRecipesImport(data);
      return parsed.ok ? JSON.stringify(parsed.data.advancedRecipes) : null;
    }
  }
}

function isImportedFileMatchingApp(
  currentState: AppState,
  dataType: DataTypeKey,
  data: unknown,
): boolean {
  const importedSlice = serializeImportedFileSlice(dataType, data);
  if (importedSlice === null) return false;
  return importedSlice === serializeDataTypeSlice(currentState, dataType);
}

function annotateUnchangedSummary(
  currentState: AppState,
  nextState: Partial<AppState>,
  summary: BulkImportSummaryItem[],
): void {
  const nextFull = applyBulkImportPreview(currentState, {
    ok: true,
    nextState,
    summary,
    fileReports: [],
    skippedFiles: [],
    failedFileCount: 0,
    totalFilesRead: 0,
    allUnchangedFromApp: false,
  });

  for (const item of summary) {
    item.unchangedFromApp =
      serializeDataTypeSlice(currentState, item.dataType) ===
      serializeDataTypeSlice(nextFull, item.dataType);
  }
}

function getAppRecordKeys(state: AppState, dataType: DataTypeKey): Set<string> {
  switch (dataType) {
    case "item-categories":
      return new Set(state.categories.items);
    case "labor-categories":
      return new Set(state.categories.labor);
    case "building-categories":
      return new Set(state.categories.buildings);
    case "recipe-categories":
      return new Set(state.categories.recipes);
    case "entity-categories":
      return new Set(state.categories.entities);
    case "entity-components":
      return new Set(state.entityComponentDefs.map((d) => d.key));
    case "items":
      return new Set(state.items.map((i) => i.id));
    case "buildings":
      return new Set(state.buildings.map((b) => b.id));
    case "recipes":
      return new Set(state.recipes.map((r) => r.id));
    case "workers":
      return new Set(state.workers.map((w) => w.id));
    case "entities":
      return new Set(state.entities.map((e) => e.id));
    case "advanced-recipes":
      return new Set(state.advancedRecipes.map((r) => r.id));
  }
}

function compareKeysWithApp(mergedKeys: Set<string>, appKeys: Set<string>) {
  let overlappingWithApp = 0;
  for (const key of mergedKeys) {
    if (appKeys.has(key)) overlappingWithApp += 1;
  }
  return {
    overlappingWithApp,
    newRecordsVsApp: mergedKeys.size - overlappingWithApp,
    removedFromApp: appKeys.size - overlappingWithApp,
    existingInApp: appKeys.size,
  };
}

function computeFolderMergeStats(
  files: { filename: string; recordKeys: string[] }[],
): Map<string, { superseded: number; overwritesEarlier: number }> {
  const stats = new Map<string, { superseded: number; overwritesEarlier: number }>();
  for (const file of files) {
    stats.set(file.filename, { superseded: 0, overwritesEarlier: 0 });
  }

  const owner = new Map<string, string>();

  for (const file of files) {
    for (const key of file.recordKeys) {
      const previousOwner = owner.get(key);
      if (previousOwner && previousOwner !== file.filename) {
        stats.get(previousOwner)!.superseded += 1;
        stats.get(file.filename)!.overwritesEarlier += 1;
      }
      owner.set(key, file.filename);
    }
  }

  return stats;
}

function parseBulkFile(
  data: unknown,
  dataType: DataTypeKey,
):
  | { ok: true; recordKeys: string[]; report: ImportReport }
  | { ok: false; message: string } {
  switch (dataType) {
    case "item-categories":
    case "labor-categories":
    case "building-categories":
    case "recipe-categories":
    case "entity-categories": {
      const parsed = parseCategoryImport(data, DATA_TYPE_LABELS[dataType]);
      if (!parsed.ok) return { ok: false, message: parsed.message };
      return {
        ok: true,
        recordKeys: parsed.data,
        report: parsed.report,
      };
    }
    case "entity-components": {
      const parsed = parseEntityComponentDefsImport(data);
      if (!parsed.ok) return { ok: false, message: parsed.message };
      return {
        ok: true,
        recordKeys: parsed.data.map((d) => d.key),
        report: parsed.report,
      };
    }
    case "items": {
      const parsed = parseItemsImport(data);
      if (!parsed.ok) return { ok: false, message: parsed.message };
      return {
        ok: true,
        recordKeys: parsed.data.items.map((i) => i.id),
        report: parsed.report,
      };
    }
    case "buildings": {
      const parsed = parseBuildingsImport(data);
      if (!parsed.ok) return { ok: false, message: parsed.message };
      return {
        ok: true,
        recordKeys: parsed.data.buildings.map((b) => b.id),
        report: parsed.report,
      };
    }
    case "recipes": {
      const parsed = parseRecipesImport(data);
      if (!parsed.ok) return { ok: false, message: parsed.message };
      return {
        ok: true,
        recordKeys: parsed.data.recipes.map((r) => r.id),
        report: parsed.report,
      };
    }
    case "workers": {
      const parsed = parseWorkersImport(data);
      if (!parsed.ok) return { ok: false, message: parsed.message };
      return {
        ok: true,
        recordKeys: parsed.data.workers.map((w) => w.id),
        report: parsed.report,
      };
    }
    case "entities": {
      const parsed = parseEntitiesImport(data);
      if (!parsed.ok) return { ok: false, message: parsed.message };
      return {
        ok: true,
        recordKeys: parsed.data.entities.map((e) => e.id),
        report: parsed.report,
      };
    }
    case "advanced-recipes": {
      const parsed = parseAdvancedRecipesImport(data);
      if (!parsed.ok) return { ok: false, message: parsed.message };
      return {
        ok: true,
        recordKeys: parsed.data.advancedRecipes.map((r) => r.id),
        report: parsed.report,
      };
    }
  }
}

function summaryFromReports(
  dataType: DataTypeKey,
  files: BucketFile[],
  recordsBeforeMerge: number,
  mergedKeys: Set<string>,
  currentState: AppState,
  reports: ImportReport[],
): BulkImportSummaryItem {
  const merged = mergeImportReports(reports);
  const appKeys = getAppRecordKeys(currentState, dataType);
  const appCompare = compareKeysWithApp(mergedKeys, appKeys);

  return {
    dataType,
    label: DATA_TYPE_LABELS[dataType],
    fileCount: files.length,
    filesParsed: files.length,
    filenames: files.map((f) => f.filename),
    recordCount: mergedKeys.size,
    recordsBeforeMerge,
    duplicatesMerged: Math.max(0, recordsBeforeMerge - mergedKeys.size),
    formatVersion: merged.formatVersion,
    formatLabel: JSON_FORMAT_VERSION_LABELS[merged.formatVersion],
    defaultsApplied: merged.defaultsApplied,
    legacyUpgrades: merged.legacyUpgrades,
    existingInApp: appCompare.existingInApp,
    overlappingWithApp: appCompare.overlappingWithApp,
    newRecordsVsApp: appCompare.newRecordsVsApp,
    removedFromApp: appCompare.removedFromApp,
    unchangedFromApp: false,
  };
}

function mergeCategoryBucket(
  dataType: DataTypeKey,
  files: BucketFile[],
): { merged: string[]; mergedKeys: Set<string>; reports: ImportReport[] } | null {
  const lists: string[][] = [];
  const reports: ImportReport[] = [];
  for (const file of files) {
    const parsed = parseCategoryImport(file.data, DATA_TYPE_LABELS[dataType]);
    if (!parsed.ok) return null;
    lists.push(parsed.data);
    reports.push(file.report);
  }
  const merged = mergeUniqueStrings(lists, true);
  return { merged, mergedKeys: new Set(merged), reports };
}

function buildPartialState(
  buckets: Map<string, ParsedBucket>,
  currentState: AppState,
): { ok: true; nextState: Partial<AppState>; summary: BulkImportSummaryItem[] } | { ok: false; message: string } {
  const nextState: Partial<AppState> = {};
  const summary: BulkImportSummaryItem[] = [];
  const entityComponentDefLists: EntityComponentDef[][] = [];

  for (const bucket of buckets.values()) {
    const { dataType, files } = bucket;
    const reports = files.map((f) => f.report);

    switch (dataType) {
      case "item-categories":
      case "labor-categories":
      case "building-categories":
      case "recipe-categories":
      case "entity-categories": {
        const categoryResult = mergeCategoryBucket(dataType, files);
        if (!categoryResult) {
          return { ok: false, message: `Failed to parse ${DATA_TYPE_LABELS[dataType]}.` };
        }
        const storeKey = CATEGORY_DATA_TYPE_TO_STORE_KEY[dataType];
        nextState.categories = {
          ...(nextState.categories as Categories | undefined),
          [storeKey]: categoryResult.merged,
        } as Categories;
        const recordsBeforeMerge = files.reduce((sum, f) => sum + f.recordKeys.length, 0);
        summary.push(
          summaryFromReports(
            dataType,
            files,
            recordsBeforeMerge,
            categoryResult.mergedKeys,
            currentState,
            categoryResult.reports,
          ),
        );
        break;
      }
      case "entity-components": {
        const lists: EntityComponentDef[][] = [];
        for (const file of files) {
          const parsed = parseEntityComponentDefsImport(file.data);
          if (!parsed.ok) return { ok: false, message: parsed.message };
          lists.push(parsed.data);
        }
        entityComponentDefLists.push(...lists);
        const merged = mergeEntityComponentDefs(lists, true);
        summary.push(
          summaryFromReports(
            dataType,
            files,
            lists.flat().length,
            new Set(merged.map((d) => d.key)),
            currentState,
            reports,
          ),
        );
        break;
      }
      case "items": {
        const itemLists: Item[][] = [];
        const defLists: CustomFieldDef[][] = [];
        for (const file of files) {
          const parsed = parseItemsImport(file.data);
          if (!parsed.ok) return { ok: false, message: parsed.message };
          itemLists.push(parsed.data.items);
          defLists.push(parsed.data.customFieldDefs);
        }
        const flatItems = itemLists.flat();
        nextState.items = mergeItems(flatItems, true);
        nextState.customFieldDefs = mergeCustomFieldDefs(defLists, true);
        summary.push(
          summaryFromReports(
            dataType,
            files,
            flatItems.length,
            new Set(nextState.items.map((i) => i.id)),
            currentState,
            reports,
          ),
        );
        break;
      }
      case "buildings": {
        const lists: Building[][] = [];
        for (const file of files) {
          const parsed = parseBuildingsImport(file.data);
          if (!parsed.ok) return { ok: false, message: parsed.message };
          lists.push(parsed.data.buildings);
        }
        const flat = lists.flat();
        nextState.buildings = mergeBuildings(flat, true);
        summary.push(
          summaryFromReports(
            dataType,
            files,
            flat.length,
            new Set(nextState.buildings.map((b) => b.id)),
            currentState,
            reports,
          ),
        );
        break;
      }
      case "recipes": {
        const lists: Recipe[][] = [];
        for (const file of files) {
          const parsed = parseRecipesImport(file.data);
          if (!parsed.ok) return { ok: false, message: parsed.message };
          lists.push(parsed.data.recipes);
        }
        const flat = lists.flat();
        nextState.recipes = mergeRecipes(flat, true);
        summary.push(
          summaryFromReports(
            dataType,
            files,
            flat.length,
            new Set(nextState.recipes.map((r) => r.id)),
            currentState,
            reports,
          ),
        );
        break;
      }
      case "workers": {
        const lists: Worker[][] = [];
        for (const file of files) {
          const parsed = parseWorkersImport(file.data);
          if (!parsed.ok) return { ok: false, message: parsed.message };
          lists.push(parsed.data.workers);
        }
        const flat = lists.flat();
        nextState.workers = mergeWorkers(flat, true);
        summary.push(
          summaryFromReports(
            dataType,
            files,
            flat.length,
            new Set(nextState.workers.map((w) => w.id)),
            currentState,
            reports,
          ),
        );
        break;
      }
      case "entities": {
        const entityLists: Entity[][] = [];
        const defLists: EntityComponentDef[][] = [];
        for (const file of files) {
          const parsed = parseEntitiesImport(file.data);
          if (!parsed.ok) return { ok: false, message: parsed.message };
          entityLists.push(parsed.data.entities);
          defLists.push(parsed.data.entityComponentDefs);
        }
        const flat = entityLists.flat();
        nextState.entities = mergeEntities(flat, true);
        entityComponentDefLists.push(...defLists);
        summary.push(
          summaryFromReports(
            dataType,
            files,
            flat.length,
            new Set(nextState.entities.map((e) => e.id)),
            currentState,
            reports,
          ),
        );
        break;
      }
      case "advanced-recipes": {
        const lists: AdvancedRecipe[][] = [];
        for (const file of files) {
          const parsed = parseAdvancedRecipesImport(file.data);
          if (!parsed.ok) return { ok: false, message: parsed.message };
          lists.push(parsed.data.advancedRecipes);
        }
        const flat = lists.flat();
        nextState.advancedRecipes = mergeAdvancedRecipes(flat, true);
        summary.push(
          summaryFromReports(
            dataType,
            files,
            flat.length,
            new Set(nextState.advancedRecipes.map((r) => r.id)),
            currentState,
            reports,
          ),
        );
        break;
      }
    }
  }

  if (entityComponentDefLists.length > 0) {
    nextState.entityComponentDefs = mergeEntityComponentDefs(
      entityComponentDefLists,
      true,
    );
  }

  annotateUnchangedSummary(currentState, nextState, summary);

  return { ok: true, nextState, summary };
}

function applyFolderMergeStats(
  fileReports: BulkImportFileReport[],
  buckets: Map<string, ParsedBucket>,
): void {
  for (const bucket of buckets.values()) {
    if (bucket.files.length <= 1) continue;
    const stats = computeFolderMergeStats(bucket.files);
    for (const fileReport of fileReports) {
      const fileStats = stats.get(fileReport.filename);
      if (!fileStats || fileReport.dataType !== bucket.dataType) continue;
      fileReport.supersededInFolder = fileStats.superseded;
      fileReport.overwritesEarlierInFolder = fileStats.overwritesEarlier;
    }
  }
}

export function previewBulkImport(
  files: { filename: string; data: unknown }[],
  currentState: AppState,
): BulkImportPreview {
  const buckets = new Map<string, ParsedBucket>();
  const skippedFiles: string[] = [];
  const fileReports: BulkImportFileReport[] = [];

  for (const { filename, data } of files) {
    const dataType = detectDataType(data, filename);

    if (!dataType) {
      skippedFiles.push(filename);
      fileReports.push({
        filename,
        status: "skipped",
        message: "Unrecognized JSON structure or filename",
        ...EMPTY_FILE_REPORT,
      });
      continue;
    }

    const appKeys = getAppRecordKeys(currentState, dataType);
    const existingInAppForType = appKeys.size;
    const parsed = parseBulkFile(data, dataType);

    if (!parsed.ok) {
      fileReports.push({
        filename,
        status: "failed",
        dataType,
        label: DATA_TYPE_LABELS[dataType],
        message: parsed.message,
        ...EMPTY_FILE_REPORT,
        existingInAppForType,
      });
      continue;
    }

    const overlappingWithApp = parsed.recordKeys.filter((key) =>
      appKeys.has(key),
    ).length;
    const matchesApp = isImportedFileMatchingApp(currentState, dataType, data);

    fileReports.push({
      filename,
      status: "parsed",
      dataType,
      label: DATA_TYPE_LABELS[dataType],
      formatLabel: JSON_FORMAT_VERSION_LABELS[parsed.report.formatVersion],
      recordsInFile: parsed.recordKeys.length,
      existingInAppForType,
      overlappingWithApp,
      newRecordsVsApp: parsed.recordKeys.length - overlappingWithApp,
      defaultsApplied: parsed.report.defaultsApplied,
      legacyUpgrades: parsed.report.legacyUpgrades,
      supersededInFolder: 0,
      overwritesEarlierInFolder: 0,
      matchesApp,
    });

    const key = dataType;
    const existing = buckets.get(key);
    const bucketFile: BucketFile = {
      filename,
      data,
      recordKeys: parsed.recordKeys,
      report: parsed.report,
    };
    if (existing) {
      existing.files.push(bucketFile);
    } else {
      buckets.set(key, { dataType, files: [bucketFile] });
    }
  }

  applyFolderMergeStats(fileReports, buckets);

  const failedFileCount = fileReports.filter((f) => f.status === "failed").length;
  const totalFilesRead = files.length;

  if (buckets.size === 0) {
    return {
      ok: false,
      message:
        failedFileCount > 0
          ? "No JSON files could be imported. See per-file errors below."
          : "No recognizable JSON files found in the selected folder.",
      fileReports,
      skippedFiles,
      failedFileCount,
      totalFilesRead,
    };
  }

  const built = buildPartialState(buckets, currentState);
  if (!built.ok) {
    return {
      ok: false,
      message: built.message,
      fileReports,
      skippedFiles,
      failedFileCount,
      totalFilesRead,
    };
  }

  const allUnchangedFromApp =
    failedFileCount === 0 &&
    built.summary.length > 0 &&
    built.summary.every((item) => item.unchangedFromApp) &&
    fileReports
      .filter((file) => file.status === "parsed")
      .every((file) => file.matchesApp);

  return {
    ok: true,
    summary: built.summary,
    fileReports,
    skippedFiles,
    failedFileCount,
    totalFilesRead,
    allUnchangedFromApp,
    nextState: built.nextState,
  };
}

export function applyBulkImportPreview(
  current: AppState,
  preview: Extract<BulkImportPreview, { ok: true }>,
): AppState {
  const categories = preview.nextState.categories
    ? { ...current.categories, ...preview.nextState.categories }
    : current.categories;

  return structuredClone({
    ...current,
    categories,
    customFieldDefs:
      preview.nextState.customFieldDefs ?? current.customFieldDefs,
    entityComponentDefs:
      preview.nextState.entityComponentDefs ?? current.entityComponentDefs,
    items: preview.nextState.items ?? current.items,
    buildings: preview.nextState.buildings ?? current.buildings,
    recipes: preview.nextState.recipes ?? current.recipes,
    workers: preview.nextState.workers ?? current.workers,
    entities: preview.nextState.entities ?? current.entities,
    advancedRecipes:
      preview.nextState.advancedRecipes ?? current.advancedRecipes,
  });
}
