import type { DataTypeKey } from "@/features/import-export/dataTypes";
import { DATA_TYPE_LABELS } from "@/features/import-export/dataTypes";
import {
  JSON_FORMAT_VERSION_LABELS,
  type JsonEnvelope,
  type JsonFormatVersion,
} from "@/features/import-export/jsonFormatVersion";

export type BulkImportSummaryItem = {
  dataType: DataTypeKey;
  label: string;
  fileCount: number;
  filesParsed: number;
  filenames: string[];
  recordCount: number;
  recordsBeforeMerge: number;
  duplicatesMerged: number;
  formatVersion: JsonFormatVersion;
  formatLabel: string;
  defaultsApplied: string[];
  legacyUpgrades: string[];
  /** Records currently stored in the app for this data type. */
  existingInApp: number;
  /** Record keys in the import that already exist in the app (will be replaced). */
  overlappingWithApp: number;
  /** Record keys in the import that are new vs the app. */
  newRecordsVsApp: number;
  /** App records not present in the import (will be removed on overwrite). */
  removedFromApp: number;
  /** Imported slice is byte-identical to what is already in the app. */
  unchangedFromApp: boolean;
};

export type BulkImportFileStatus = "parsed" | "skipped" | "failed";

export type BulkImportFileReport = {
  filename: string;
  status: BulkImportFileStatus;
  dataType?: DataTypeKey;
  label?: string;
  message?: string;
  formatLabel?: string;
  recordsInFile: number;
  /** App record count for this data type at preview time. */
  existingInAppForType: number;
  /** Keys in this file that already exist in the app. */
  overlappingWithApp: number;
  /** Keys in this file that are new compared to the app. */
  newRecordsVsApp: number;
  defaultsApplied: string[];
  legacyUpgrades: string[];
  /** When multiple folder files share a type: ids from this file replaced by a later file. */
  supersededInFolder: number;
  /** When multiple folder files share a type: ids from this file that replace an earlier file. */
  overwritesEarlierInFolder: number;
  /** Parsed file content matches the current app slice for its data type. */
  matchesApp: boolean;
};

export type ImportReportDataType = DataTypeKey | "category-list";

export interface ImportReport {
  dataType: ImportReportDataType;
  label: string;
  formatVersion: JsonFormatVersion;
  envelope: JsonEnvelope;
  recordsRead: number;
  recordsImported: number;
  defaultsApplied: string[];
  legacyUpgrades: string[];
  /** Set when multiple source files were merged (bulk import). */
  filenames?: string[];
  filesParsed?: number;
  recordsBeforeMerge?: number;
  duplicatesMerged?: number;
}

export function createImportReport(
  partial: Omit<ImportReport, "label"> & { label?: string },
): ImportReport {
  return {
    ...partial,
    label: partial.label ?? DATA_TYPE_LABELS[partial.dataType as DataTypeKey] ?? partial.dataType,
  };
}

function uniqueNonEmpty(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function formatVersionLine(report: ImportReport): string {
  return `Format: ${JSON_FORMAT_VERSION_LABELS[report.formatVersion]} (${report.envelope.replace("-", " ")})`;
}

function formatDefaultsLine(defaults: string[]): string | null {
  if (defaults.length === 0) return null;
  return `Defaults filled: ${defaults.join(", ")}`;
}

function formatLegacyLine(upgrades: string[]): string | null {
  if (upgrades.length === 0) return null;
  return `Legacy upgrades: ${upgrades.join(", ")}`;
}

/** Toast message after a successful single-file import. */
export function formatImportSuccessToast(report: ImportReport): string {
  const lines = [
    `Import complete — ${report.recordsImported} ${report.label.toLowerCase()} record(s).`,
    formatVersionLine(report),
    `Parsed ${report.recordsRead} record(s) from file.`,
  ];

  const defaults = formatDefaultsLine(report.defaultsApplied);
  if (defaults) lines.push(defaults);

  const legacy = formatLegacyLine(report.legacyUpgrades);
  if (legacy) lines.push(legacy);

  return lines.join("\n");
}

/** Toast with merge/replace outcome stats appended. */
export function formatImportSuccessToastWithStats(
  report: ImportReport,
  stats: {
    mode: "replace" | "merge";
    added: number;
    updated: number;
    removed: number;
    finalCount: number;
  },
): string {
  const base = formatImportSuccessToast(report);

  if (stats.mode === "replace") {
    const removed =
      stats.removed > 0 ? ` (${stats.removed} removed from app)` : "";
    return `${base}\nApplied replace: ${stats.finalCount} record(s)${removed}`;
  }

  const parts = [`Applied merge: ${stats.finalCount} total`];
  if (stats.added > 0) parts.push(`+${stats.added} new`);
  if (stats.updated > 0) parts.push(`${stats.updated} updated`);
  if (stats.removed > 0) parts.push(`${stats.removed} removed`);
  return `${base}\n${parts.join(", ")}`;
}

/** Preview text shown in the overwrite confirmation dialog (single file). */
export function formatImportPreviewDialog(report: ImportReport): string {
  const lines = [
    `${report.label}: ${report.recordsImported} record(s) ready to import`,
    formatVersionLine(report),
  ];

  if (report.recordsRead !== report.recordsImported) {
    lines.push(
      `Note: ${report.recordsRead - report.recordsImported} record(s) skipped during validation.`,
    );
  }

  const defaults = formatDefaultsLine(report.defaultsApplied);
  if (defaults) lines.push(defaults);

  const legacy = formatLegacyLine(report.legacyUpgrades);
  if (legacy) lines.push(legacy);

  return lines.join("\n");
}

/** Preview list item for bulk import confirmation dialog. */
export function formatBulkImportSummaryLine(item: BulkImportSummaryItem): string {
  const parts = [
    `${item.label}: ${item.recordCount} record(s) after folder merge`,
    `[${item.formatLabel}]`,
    `app had ${item.existingInApp}`,
  ];

  if (item.overlappingWithApp > 0) {
    parts.push(`${item.overlappingWithApp} will update existing`);
  }
  if (item.newRecordsVsApp > 0) {
    parts.push(`${item.newRecordsVsApp} new`);
  }
  if (item.unchangedFromApp) {
    parts.push("matches app exactly — no changes");
  } else if (item.removedFromApp > 0) {
    parts.push(`${item.removedFromApp} app record(s) removed`);
  }

  if (item.filesParsed > 1) {
    parts.push(
      `${item.filesParsed} folder files merged (${item.recordsBeforeMerge} → ${item.recordCount})`,
    );
    if (item.duplicatesMerged > 0) {
      parts.push(`${item.duplicatesMerged} duplicate(s) in folder`);
    }
  }

  return parts.join(" · ");
}

export function formatBulkImportFileLine(file: BulkImportFileReport): string {
  if (file.status === "skipped") {
    return `✗ ${file.filename} — skipped (${file.message ?? "unrecognized"})`;
  }
  if (file.status === "failed") {
    return `✗ ${file.filename} — failed${file.label ? ` (${file.label})` : ""}: ${file.message ?? "parse error"}`;
  }

  const parts = [
    `✓ ${file.filename} — ${file.label ?? file.dataType}`,
    `${file.recordsInFile} record(s)`,
  ];

  if (file.formatLabel) parts.push(file.formatLabel);
  if (file.existingInAppForType > 0) {
    parts.push(`app has ${file.existingInAppForType}`);
  }
  if (file.overlappingWithApp > 0) {
    parts.push(`${file.overlappingWithApp} update existing`);
  }
  if (file.newRecordsVsApp > 0) {
    parts.push(`${file.newRecordsVsApp} new`);
  }
  if (file.matchesApp) {
    parts.push("matches current app data");
  }
  if (file.supersededInFolder > 0) {
    parts.push(`${file.supersededInFolder} superseded by later folder file(s)`);
  }
  if (file.overwritesEarlierInFolder > 0) {
    parts.push(`${file.overwritesEarlierInFolder} overwrite earlier folder file(s)`);
  }
  if (file.defaultsApplied.length > 0) {
    parts.push(`defaults: ${file.defaultsApplied.join(", ")}`);
  }
  if (file.legacyUpgrades.length > 0) {
    parts.push(`legacy: ${file.legacyUpgrades.join(", ")}`);
  }

  return parts.join(" · ");
}

/** Toast after bulk import merge completes. */
export function formatBulkImportSuccessToast(
  summary: BulkImportSummaryItem[],
  fileReports: BulkImportFileReport[],
  skippedFiles: string[],
  totalFilesRead: number,
  failedCount: number,
  allUnchangedFromApp: boolean,
): string {
  const parsedCount = fileReports.filter((f) => f.status === "parsed").length;
  const skippedCount =
    fileReports.filter((f) => f.status === "skipped").length + skippedFiles.length;

  const lines = [
    allUnchangedFromApp
      ? `Bulk import complete — all ${parsedCount} file(s) match the current app (no data changes).`
      : failedCount > 0
        ? `Bulk import finished with errors — ${parsedCount}/${totalFilesRead} file(s) applied.`
        : skippedCount > 0
          ? `Bulk import complete — ${parsedCount}/${totalFilesRead} file(s) applied, ${skippedCount} skipped.`
          : `Bulk import complete — all ${totalFilesRead} file(s) applied.`,
    "",
    "Per file:",
  ];

  for (const file of fileReports) {
    lines.push(formatBulkImportFileLine(file));
  }

  for (const filename of skippedFiles) {
    if (!fileReports.some((f) => f.filename === filename)) {
      lines.push(`✗ ${filename} — skipped (unrecognized type)`);
    }
  }

  if (summary.length > 0) {
    lines.push("", "Data types (folder merge → app overwrite):");
    for (const item of summary) {
      lines.push(`• ${formatBulkImportSummaryLine(item)}`);
    }
  }

  return lines.join("\n");
}

/** Dialog body for bulk import preview. */
export function formatBulkImportPreviewOverview(
  fileReports: BulkImportFileReport[],
  summary: BulkImportSummaryItem[],
  totalFilesRead: number,
  allUnchangedFromApp: boolean,
): string {
  const parsed = fileReports.filter((f) => f.status === "parsed").length;
  const failed = fileReports.filter((f) => f.status === "failed").length;
  const skipped = fileReports.filter((f) => f.status === "skipped").length;

  const lines = [
    allUnchangedFromApp
      ? "All recognized files match the data currently loaded in the app. Import will not change anything."
      : `Read ${totalFilesRead} JSON file(s): ${parsed} parsed, ${failed} failed, ${skipped} skipped.`,
    "",
    "Each recognized file replaces its data type in the app after folder files are merged (later file wins for duplicate ids).",
  ];

  if (summary.length > 0) {
    lines.push("", "Result by data type:");
    for (const item of summary) {
      lines.push(`• ${formatBulkImportSummaryLine(item)}`);
    }
  }

  return lines.join("\n");
}

/** Short summary shown after bulk import completes. */
export function formatBulkImportResultHeadline(
  summary: BulkImportSummaryItem[],
  allUnchangedFromApp: boolean,
  savedToStorage: boolean,
): string {
  if (allUnchangedFromApp) {
    return savedToStorage
      ? "Import applied and saved. All data types already matched the app — no visible changes."
      : "All data types already matched the app — no visible changes.";
  }

  const changed = summary.filter((item) => !item.unchangedFromApp);
  const parts = changed.map((item) => {
    const deltas: string[] = [];
    if (item.newRecordsVsApp > 0) deltas.push(`+${item.newRecordsVsApp} new`);
    if (item.overlappingWithApp > 0) deltas.push(`${item.overlappingWithApp} updated`);
    if (item.removedFromApp > 0) deltas.push(`-${item.removedFromApp} removed`);
    return `${item.label} (${item.existingInApp} → ${item.recordCount}${deltas.length ? `: ${deltas.join(", ")}` : ""})`;
  });

  const headline = `${changed.length} data type(s) changed`;
  return savedToStorage
    ? `${headline} and saved to browser storage:\n${parts.join("\n")}`
    : `${headline}:\n${parts.join("\n")}`;
}

export function mergeImportReports(reports: ImportReport[]): Pick<
  ImportReport,
  "formatVersion" | "envelope" | "defaultsApplied" | "legacyUpgrades"
> {
  const formatVersions = reports.map((r) => r.formatVersion);
  const maxVersion = Math.max(...formatVersions) as JsonFormatVersion;
  const envelopes = uniqueNonEmpty(reports.map((r) => r.envelope));

  return {
    formatVersion: maxVersion,
    envelope: envelopes.length === 1 ? (envelopes[0] as JsonEnvelope) : "wrapped-object",
    defaultsApplied: uniqueNonEmpty(reports.flatMap((r) => r.defaultsApplied)),
    legacyUpgrades: uniqueNonEmpty(reports.flatMap((r) => r.legacyUpgrades)),
  };
}
