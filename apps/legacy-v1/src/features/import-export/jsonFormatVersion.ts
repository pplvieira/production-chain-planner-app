/** Current JSON export format version written by exportPayload. */
export const CURRENT_JSON_FORMAT_VERSION = 2;

/**
 * JSON file format versions (per-file, not LocalStorage state version).
 *
 * v0 — bare arrays or wrapped objects without `dataType`
 * v1 — wrapped exports with `dataType` but no `formatVersion`
 * v2 — typed exports with both `dataType` and `formatVersion`
 */
export type JsonFormatVersion = 0 | 1 | 2;

export type JsonEnvelope = "bare-array" | "wrapped-object" | "typed-export";

export const JSON_FORMAT_VERSION_LABELS: Record<JsonFormatVersion, string> = {
  0: "Legacy v0 (bare array or untyped wrapper)",
  1: "Typed v1 (dataType, no formatVersion)",
  2: "Current v2 (dataType + formatVersion)",
};

/** Changelog for documentation and import feedback. */
export const JSON_FORMAT_VERSION_HISTORY: {
  version: JsonFormatVersion;
  summary: string;
}[] = [
  {
    version: 0,
    summary:
      "Bare arrays or wrapped objects without dataType. UUID entity IDs, snake_case fields (construction_labor, labor_requirements), worker labor amount instead of proficiency.",
  },
  {
    version: 1,
    summary:
      "Wrapped exports with dataType. Missing formatVersion, idLinkedToName, and newer worker scalar fields are filled on import.",
  },
  {
    version: 2,
    summary:
      "Full typed exports with formatVersion, idLinkedToName, worker proficiency, kebab-case IDs, and bulk I/O metadata.",
  },
];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function detectJsonFormat(data: unknown): {
  formatVersion: JsonFormatVersion;
  envelope: JsonEnvelope;
  declaredDataType?: string;
} {
  if (Array.isArray(data)) {
    return { formatVersion: 0, envelope: "bare-array" };
  }

  const record = asRecord(data);
  if (!record) {
    return { formatVersion: 0, envelope: "wrapped-object" };
  }

  const declaredDataType =
    typeof record.dataType === "string" ? record.dataType : undefined;

  if (typeof record.formatVersion === "number") {
    const raw = record.formatVersion;
    const formatVersion = (
      raw >= 0 && raw <= CURRENT_JSON_FORMAT_VERSION ? raw : 0
    ) as JsonFormatVersion;
    return {
      formatVersion,
      envelope: declaredDataType ? "typed-export" : "wrapped-object",
      declaredDataType,
    };
  }

  if (declaredDataType) {
    return { formatVersion: 1, envelope: "typed-export", declaredDataType };
  }

  return { formatVersion: 0, envelope: "wrapped-object" };
}
