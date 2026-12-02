import type { CategoryType } from "@/domain/schemas";
import { CATEGORY_LABELS } from "@/domain/schemas";
import {
  DATA_TYPE_LABELS,
  type DataTypeKey,
} from "@/features/import-export/dataTypes";
import { detectDataType } from "@/features/import-export/detectDataType";
import type { ImportConflictSession } from "@/components/shared/ImportConflictDialog";
import {
  applyImportResolution,
  analyzeImportConflicts,
  DEFAULT_IMPORT_RESOLUTION,
  formatApplyStatsLine,
  type ImportApplyStats,
  type ImportFileResolution,
  type ImportStatePatch,
  type ParsedImportPayload,
} from "@/features/import-export/importConflict";
import type { ImportReport } from "@/features/import-export/importReport";
import {
  formatImportSuccessToast,
  formatImportSuccessToastWithStats,
} from "@/features/import-export/importReport";
import { JSON_FORMAT_VERSION_LABELS } from "@/features/import-export/jsonFormatVersion";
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
import { getAppStateSnapshot, useAppStore } from "@/store/appStore";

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

type ParseSuccess = {
  ok: true;
  dataType: DataTypeKey;
  label: string;
  report: ImportReport;
  payload: ParsedImportPayload;
};

type ParseFailure = {
  ok: false;
  dataType?: DataTypeKey;
  label?: string;
  message: string;
};

type ParseResult = ParseSuccess | ParseFailure;

export function parseImportPayload(
  dataType: DataTypeKey,
  data: unknown,
): ParseResult {
  return parseByDataType(dataType, data);
}

function parseByDataType(
  dataType: DataTypeKey,
  data: unknown,
): ParseResult {
  const label = DATA_TYPE_LABELS[dataType];

  switch (dataType) {
    case "item-categories":
    case "labor-categories":
    case "building-categories":
    case "recipe-categories":
    case "entity-categories": {
      const categoryType = CATEGORY_DATA_TYPE_TO_TYPE[dataType];
      const categoryLabel = CATEGORY_LABELS[categoryType];
      const parsed = parseCategoryImport(
        data,
        `${categoryLabel} categories`,
      );
      if (!parsed.ok) {
        return { ok: false, dataType, label, message: parsed.message };
      }
      return {
        ok: true,
        dataType,
        label,
        report: parsed.report,
        payload: { dataType, categories: parsed.data },
      };
    }
    case "entity-components": {
      const parsed = parseEntityComponentDefsImport(data);
      if (!parsed.ok) {
        return { ok: false, dataType, label, message: parsed.message };
      }
      return {
        ok: true,
        dataType,
        label,
        report: parsed.report,
        payload: { dataType, entityComponentDefs: parsed.data },
      };
    }
    case "items": {
      const parsed = parseItemsImport(data);
      if (!parsed.ok) {
        return { ok: false, dataType, label, message: parsed.message };
      }
      return {
        ok: true,
        dataType,
        label,
        report: parsed.report,
        payload: {
          dataType,
          items: parsed.data.items,
          customFieldDefs: parsed.data.customFieldDefs,
        },
      };
    }
    case "buildings": {
      const parsed = parseBuildingsImport(data);
      if (!parsed.ok) {
        return { ok: false, dataType, label, message: parsed.message };
      }
      return {
        ok: true,
        dataType,
        label,
        report: parsed.report,
        payload: { dataType, buildings: parsed.data.buildings },
      };
    }
    case "recipes": {
      const parsed = parseRecipesImport(data);
      if (!parsed.ok) {
        return { ok: false, dataType, label, message: parsed.message };
      }
      return {
        ok: true,
        dataType,
        label,
        report: parsed.report,
        payload: { dataType, recipes: parsed.data.recipes },
      };
    }
    case "workers": {
      const parsed = parseWorkersImport(data);
      if (!parsed.ok) {
        return { ok: false, dataType, label, message: parsed.message };
      }
      return {
        ok: true,
        dataType,
        label,
        report: parsed.report,
        payload: { dataType, workers: parsed.data.workers },
      };
    }
    case "entities": {
      const parsed = parseEntitiesImport(data);
      if (!parsed.ok) {
        return { ok: false, dataType, label, message: parsed.message };
      }
      return {
        ok: true,
        dataType,
        label,
        report: parsed.report,
        payload: {
          dataType,
          entities: parsed.data.entities,
          entityComponentDefs: parsed.data.entityComponentDefs,
        },
      };
    }
    case "advanced-recipes": {
      const parsed = parseAdvancedRecipesImport(data);
      if (!parsed.ok) {
        return { ok: false, dataType, label, message: parsed.message };
      }
      return {
        ok: true,
        dataType,
        label,
        report: parsed.report,
        payload: {
          dataType,
          advancedRecipes: parsed.data.advancedRecipes,
        },
      };
    }
  }
}

export type SingleFileImportAnalysis =
  | {
      ok: true;
      filename: string;
      dataType: DataTypeKey;
      label: string;
      report: ImportReport;
      conflict: ReturnType<typeof analyzeImportConflicts>;
      payload: ParsedImportPayload;
    }
  | {
      ok: false;
      filename: string;
      dataType?: DataTypeKey;
      label?: string;
      message: string;
    };

export function analyzeSingleFileImport(
  filename: string,
  data: unknown,
  explicitDataType?: DataTypeKey,
): SingleFileImportAnalysis {
  const dataType = explicitDataType ?? detectDataType(data, filename);
  if (!dataType) {
    return {
      ok: false,
      filename,
      message: "Unrecognized JSON structure or filename.",
    };
  }

  const parsed = parseByDataType(dataType, data);
  if (!parsed.ok) {
    return {
      ok: false,
      filename,
      dataType: parsed.dataType,
      label: parsed.label,
      message: parsed.message,
    };
  }

  const state = getAppStateSnapshot();
  const conflict = analyzeImportConflicts(
    parsed.dataType,
    state,
    parsed.payload,
  );

  return {
    ok: true,
    filename,
    dataType: parsed.dataType,
    label: parsed.label,
    report: parsed.report,
    conflict,
    payload: parsed.payload,
  };
}

function applyPatchToStore(patch: ImportStatePatch): void {
  const store = useAppStore.getState();

  switch (patch.kind) {
    case "categories":
      store.setCategories(patch.categoryType, patch.categories);
      break;
    case "entity-components":
      store.setEntityComponentDefs(patch.entityComponentDefs);
      break;
    case "items":
      store.setItems(patch.items, patch.customFieldDefs);
      break;
    case "buildings":
      store.setBuildings(patch.buildings);
      break;
    case "recipes":
      store.setRecipes(patch.recipes);
      break;
    case "workers":
      store.setWorkers(patch.workers);
      break;
    case "entities":
      store.setEntities(patch.entities, patch.entityComponentDefs);
      break;
    case "advanced-recipes":
      store.setAdvancedRecipes(patch.advancedRecipes);
      break;
  }
}

export type SingleFileImportOutcome =
  | {
      ok: true;
      filename: string;
      dataType: DataTypeKey;
      label: string;
      message: string;
      report: ImportReport;
      applyStats: ImportApplyStats;
    }
  | {
      ok: false;
      filename: string;
      dataType?: DataTypeKey;
      label?: string;
      message: string;
    };

export function applySingleFileImport(
  filename: string,
  data: unknown,
  resolution: ImportFileResolution = DEFAULT_IMPORT_RESOLUTION,
  explicitDataType?: DataTypeKey,
): SingleFileImportOutcome {
  const analysis = analyzeSingleFileImport(filename, data, explicitDataType);
  if (!analysis.ok) {
    return {
      ok: false,
      filename,
      dataType: analysis.dataType,
      label: analysis.label,
      message: analysis.message,
    };
  }

  const state = getAppStateSnapshot();
  const { stats, patch } = applyImportResolution(
    analysis.dataType,
    state,
    analysis.payload,
    resolution,
  );

  applyPatchToStore(patch);

  return {
    ok: true,
    filename,
    dataType: analysis.dataType,
    label: analysis.label,
    report: analysis.report,
    applyStats: stats,
    message: formatImportSuccessToastWithStats(analysis.report, stats),
  };
}

export function buildImportConflictSession(
  files: { filename: string; data: unknown }[],
): ImportConflictSession {
  const entries: ImportConflictSession["files"] = [];

  for (const { filename, data } of files) {
    const analysis = analyzeSingleFileImport(filename, data);
    if (!analysis.ok) {
      const dataType = detectDataType(data, filename);
      entries.push({
        filename,
        status: dataType ? "failed" : "skipped",
        dataType: analysis.dataType,
        label: analysis.label,
        message: analysis.message,
      });
      continue;
    }

    entries.push({
      filename,
      status: "ready",
      dataType: analysis.dataType,
      label: analysis.label,
      message: "Ready to import",
      conflict: analysis.conflict,
      formatLabel: JSON_FORMAT_VERSION_LABELS[analysis.report.formatVersion],
    });
  }

  const readyCount = entries.filter((file) => file.status === "ready").length;
  const failedCount = entries.filter((file) => file.status === "failed").length;
  const skippedCount = entries.filter((file) => file.status === "skipped").length;

  if (readyCount === 0) {
    return {
      ok: false,
      message:
        failedCount > 0
          ? "No JSON files could be imported. See per-file errors below."
          : "No recognizable JSON files found in the selected folder.",
      files: entries,
      totalFilesRead: files.length,
    };
  }

  return {
    ok: true,
    message: `Review ${readyCount} importable file(s) (${failedCount} failed, ${skippedCount} skipped).`,
    files: entries,
    totalFilesRead: files.length,
  };
}

export function applyBulkImportSequential(
  files: { filename: string; data: unknown }[],
  resolutions: Map<string, ImportFileResolution>,
): SingleFileImportOutcome[] {
  const results: SingleFileImportOutcome[] = [];
  for (const { filename, data } of files) {
    const resolution =
      resolutions.get(filename) ?? DEFAULT_IMPORT_RESOLUTION;
    results.push(applySingleFileImport(filename, data, resolution));
  }
  return results;
}

export function formatBulkSequentialToast(
  results: SingleFileImportOutcome[],
): string {
  const succeeded = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);

  const lines = [
    failed.length > 0
      ? `Bulk import finished — ${succeeded.length}/${results.length} file(s) imported.`
      : `Bulk import complete — all ${results.length} file(s) imported.`,
    "",
    "Per file:",
  ];

  for (const result of results) {
    if (result.ok) {
      lines.push(
        `✓ ${result.filename} — ${result.label}: ${formatApplyStatsLine(result.applyStats)}`,
      );
    } else {
      lines.push(
        `✗ ${result.filename}${result.label ? ` — ${result.label}` : ""}: ${result.message}`,
      );
    }
  }

  return lines.join("\n");
}

/** @deprecated Use buildImportConflictSession instead */
export type BulkSequentialFilePreview = ImportConflictSession["files"][number];
export type BulkSequentialPreview = ImportConflictSession;

/** @deprecated Use buildImportConflictSession instead */
export function previewBulkImportSequential(
  files: { filename: string; data: unknown }[],
): ImportConflictSession {
  return buildImportConflictSession(files);
}

export { formatImportSuccessToast };
