import { strToU8, zipSync } from "fflate";
import { exportAllPayloads } from "@/features/import-export/dataTypes";
import {
  pickDirectoryForWrite,
  writeJsonFile,
} from "@/lib/folderAccess";
import { downloadBlob } from "@/lib/utils";
import type { AppState } from "@/domain/schemas";

export const BULK_EXPORT_ZIP_FILENAME = "production-chain-data.zip";

export type BulkExportResult =
  | { ok: true; mode: "folder"; fileCount: number }
  | { ok: true; mode: "zip"; fileCount: number }
  | { ok: false; message: string };

function downloadBulkZip(
  payloads: { filename: string; payload: unknown }[],
): void {
  const zipEntries: Record<string, Uint8Array> = {};
  for (const { filename, payload } of payloads) {
    zipEntries[filename] = strToU8(JSON.stringify(payload, null, 2));
  }
  const zipped = zipSync(zipEntries);
  downloadBlob(BULK_EXPORT_ZIP_FILENAME, zipped, "application/zip");
}

export async function bulkExportState(state: AppState): Promise<BulkExportResult> {
  const payloads = exportAllPayloads(state);

  try {
    const dirHandle = await pickDirectoryForWrite();
    if (dirHandle) {
      for (const { filename, payload } of payloads) {
        await writeJsonFile(dirHandle, filename, payload);
      }
      return { ok: true, mode: "folder", fileCount: payloads.length };
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { ok: false, message: "Export cancelled." };
    }
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Export failed.",
    };
  }

  downloadBulkZip(payloads);
  return {
    ok: true,
    mode: "zip",
    fileCount: payloads.length,
  };
}
