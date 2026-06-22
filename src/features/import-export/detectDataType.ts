import {
  DATA_TYPE_FILENAMES,
  DATA_TYPE_KEYS,
  type DataTypeKey,
} from "@/features/import-export/dataTypes";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isDataTypeKey(value: unknown): value is DataTypeKey {
  return (
    typeof value === "string" &&
    (DATA_TYPE_KEYS as readonly string[]).includes(value)
  );
}

function detectFromStructure(data: unknown): DataTypeKey | null {
  if (Array.isArray(data)) {
    if (
      data.every((entry) => typeof entry === "string") ||
      data.length === 0
    ) {
      return null;
    }
    return null;
  }

  const record = asRecord(data);
  if (!record) return null;

  if (Array.isArray(record.advancedRecipes)) return "advanced-recipes";
  if (Array.isArray(record.workers)) return "workers";
  if (Array.isArray(record.buildings)) return "buildings";
  if (Array.isArray(record.recipes)) return "recipes";
  if (Array.isArray(record.items)) return "items";
  if (Array.isArray(record.entities)) return "entities";

  if (Array.isArray(record.entityComponentDefs) && !record.entities) {
    return "entity-components";
  }

  if (Array.isArray(record.categories)) {
    const dataType = record.dataType;
    if (isDataTypeKey(dataType) && dataType.endsWith("-categories")) {
      return dataType;
    }
    return null;
  }

  return null;
}

function detectFromFilename(filename: string): DataTypeKey | null {
  const normalized = filename.toLowerCase().split(/[/\\]/).pop() ?? filename;
  for (const dataType of DATA_TYPE_KEYS) {
    if (normalized === DATA_TYPE_FILENAMES[dataType]) {
      return dataType;
    }
  }
  return null;
}

export function detectDataType(
  data: unknown,
  filename?: string,
): DataTypeKey | null {
  const record = asRecord(data);
  if (record && isDataTypeKey(record.dataType)) {
    return record.dataType;
  }

  const structural = detectFromStructure(data);
  if (structural) return structural;

  if (Array.isArray(data)) {
    if (filename) {
      const fromName = detectFromFilename(filename);
      if (fromName?.endsWith("-categories")) return fromName;
    }
    return null;
  }

  if (filename) {
    return detectFromFilename(filename);
  }

  return null;
}
