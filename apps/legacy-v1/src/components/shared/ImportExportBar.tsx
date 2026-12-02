import { useCallback, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  ImportConflictDialog,
  type ImportConflictSession,
} from "@/components/shared/ImportConflictDialog";
import type { DataTypeKey } from "@/features/import-export/dataTypes";
import type { ImportFileResolution } from "@/features/import-export/importConflict";
import {
  analyzeSingleFileImport,
  applySingleFileImport,
} from "@/features/import-export/singleFileImport";
import { cn, downloadJson, parseJsonFile } from "@/lib/utils";
import { notifyError, notifySuccess } from "@/store/toastStore";

export type ImportResult = { ok: boolean; message: string };

interface ImportExportBarProps {
  exportLabel: string;
  importLabel: string;
  /** When set, skips auto-detection from file content/name. */
  dataType?: DataTypeKey;
  onExport: () => void;
  onImportSuccess?: () => void;
  onImportError?: (message: string) => void;
}

export function ImportExportBar({
  exportLabel,
  importLabel,
  dataType,
  onExport,
  onImportSuccess,
  onImportError,
}: ImportExportBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pendingFile, setPendingFile] = useState<{
    filename: string;
    data: unknown;
  } | null>(null);
  const [session, setSession] = useState<ImportConflictSession | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleFile = useCallback(
    async (file: File) => {
      try {
        const data = await parseJsonFile(file);
        const analysis = analyzeSingleFileImport(file.name, data, dataType);
        if (!analysis.ok) {
          notifyError(analysis.message);
          onImportError?.(analysis.message);
          return;
        }

        setPendingFile({ filename: file.name, data });
        setSession({
          ok: true,
          message: "Review how this file should merge with existing app data.",
          totalFilesRead: 1,
          files: [
            {
              filename: file.name,
              status: "ready",
              dataType: analysis.dataType,
              label: analysis.label,
              message: "Ready to import",
              conflict: analysis.conflict,
            },
          ],
        });
        setConfirmOpen(true);
      } catch {
        const msg = "Invalid JSON file.";
        notifyError(msg);
        onImportError?.(msg);
      }
    },
    [dataType, onImportError],
  );

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  };

  const handleExport = () => {
    try {
      onExport();
      notifySuccess(`${exportLabel} completed.`);
    } catch (error) {
      notifyError(
        error instanceof Error ? error.message : "Export failed.",
      );
    }
  };

  const confirmImport = (resolutions: Map<string, ImportFileResolution>) => {
    if (!pendingFile) {
      setConfirmOpen(false);
      return;
    }

    const resolution =
      resolutions.get(pendingFile.filename) ?? {
        mode: "merge" as const,
        duplicatePolicy: "keepIncoming" as const,
      };

    const result = applySingleFileImport(
      pendingFile.filename,
      pendingFile.data,
      resolution,
      dataType,
    );

    if (result.ok) {
      notifySuccess(result.message, { durationMs: 30000, scrollable: true });
      onImportSuccess?.();
    } else {
      console.error("Import failed:", result.message);
      notifyError(result.message);
      onImportError?.(result.message);
    }

    setPendingFile(null);
    setSession(null);
    setConfirmOpen(false);
  };

  return (
    <>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExport}>
            {exportLabel}
          </Button>
          <div
            className={cn(
              "rounded-md border border-dashed px-3 py-2 text-sm transition-colors",
              dragOver && "border-primary bg-primary/10",
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
          >
            <Button
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              {importLabel}
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </div>

      <ImportConflictDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) {
            setPendingFile(null);
            setSession(null);
          }
        }}
        session={session}
        onConfirm={confirmImport}
        confirmLabel="Confirm import"
      />
    </>
  );
}

export { downloadJson };
