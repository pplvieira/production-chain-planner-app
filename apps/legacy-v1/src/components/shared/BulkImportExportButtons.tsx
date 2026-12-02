import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ImportConflictDialog,
  type ImportConflictSession,
} from "@/components/shared/ImportConflictDialog";
import {
  applyBulkImportSequential,
  buildImportConflictSession,
  type SingleFileImportOutcome,
} from "@/features/import-export/singleFileImport";
import type { ImportFileResolution } from "@/features/import-export/importConflict";
import { bulkExportState } from "@/features/import-export/bulkExport";
import {
  pickDirectoryForRead,
  pickFolderViaInput,
  readJsonFilesFromDirectory,
  readJsonFilesFromFileList,
} from "@/lib/folderAccess";
import { cn } from "@/lib/utils";
import { getAppStateSnapshot } from "@/store/appStore";
import { notifyError, notifySuccess } from "@/store/toastStore";

type DialogPhase = "conflict" | "result";

type PendingFile = { filename: string; data: unknown };

function fileStatusClass(status: "done" | "error"): string {
  switch (status) {
    case "done":
      return "border-emerald-500/30 bg-emerald-500/10";
    case "error":
      return "border-destructive/40 bg-destructive/10";
  }
}

function formatResultLine(result: SingleFileImportOutcome): string {
  if (result.ok) {
    return `✓ ${result.filename} — ${result.label}: ${result.message.split("\n").pop() ?? result.message}`;
  }
  return `✗ ${result.filename}${result.label ? ` — ${result.label}` : ""}: ${result.message}`;
}

export function BulkImportExportButtons() {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dialogPhase, setDialogPhase] = useState<DialogPhase>("conflict");
  const [session, setSession] = useState<ImportConflictSession | null>(null);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [importResults, setImportResults] = useState<SingleFileImportOutcome[] | null>(
    null,
  );
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const resetDialog = useCallback(() => {
    setConfirmOpen(false);
    setDialogPhase("conflict");
    setSession(null);
    setPendingFiles([]);
    setImportResults(null);
  }, []);

  const handleBulkExport = useCallback(async () => {
    setExporting(true);
    try {
      const result = await bulkExportState(getAppStateSnapshot());

      if (!result.ok) {
        notifyError(result.message);
        return;
      }

      if (result.mode === "folder") {
        notifySuccess(
          `Exported ${result.fileCount} JSON files to the selected folder.`,
        );
        return;
      }

      notifySuccess(
        `Downloaded ${result.fileCount} JSON files as production-chain-data.zip.`,
      );
    } finally {
      setExporting(false);
    }
  }, []);

  const processFiles = useCallback((files: PendingFile[]) => {
    setDialogPhase("conflict");
    setImportResults(null);
    setPendingFiles(files);
    setSession(buildImportConflictSession(files));
    setConfirmOpen(true);
  }, []);

  const handleBulkImport = useCallback(async () => {
    setImporting(true);
    try {
      const dirHandle = await pickDirectoryForRead();
      if (dirHandle) {
        const files = await readJsonFilesFromDirectory(dirHandle);
        if (files.length === 0) {
          notifyError("No JSON files found in the selected folder.");
          return;
        }
        processFiles(files);
        return;
      }

      if (folderInputRef.current) {
        const fileList = await pickFolderViaInput(folderInputRef.current);
        if (!fileList || fileList.length === 0) return;
        const files = await readJsonFilesFromFileList(fileList);
        if (files.length === 0) {
          notifyError("No JSON files found in the selected folder.");
          return;
        }
        processFiles(files);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      notifyError(
        error instanceof Error ? error.message : "Bulk import failed.",
      );
    } finally {
      setImporting(false);
    }
  }, [processFiles]);

  const confirmImport = (resolutions: Map<string, ImportFileResolution>) => {
    if (!session?.ok || pendingFiles.length === 0) {
      resetDialog();
      return;
    }

    const importableFiles = pendingFiles.filter(({ filename }) => {
      const entry = session.files.find((file) => file.filename === filename);
      return entry?.status === "ready";
    });

    const results = applyBulkImportSequential(importableFiles, resolutions);
    setImportResults(results);
    setDialogPhase("result");
    setConfirmOpen(true);
  };

  const isResultPhase = dialogPhase === "result" && importResults !== null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleBulkExport()}
          disabled={exporting}
        >
          {exporting ? "Exporting…" : "Bulk download"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleBulkImport()}
          disabled={importing}
        >
          {importing ? "Importing…" : "Bulk upload"}
        </Button>
        <input
          ref={folderInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          multiple
          {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
        />
      </div>

      <ImportConflictDialog
        open={confirmOpen && !isResultPhase}
        onOpenChange={(open) => {
          if (!open) resetDialog();
        }}
        session={session}
        onConfirm={confirmImport}
      />

      <Dialog
        open={confirmOpen && isResultPhase}
        onOpenChange={(open) => {
          if (!open) resetDialog();
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-hidden sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Bulk upload complete</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2 pt-1">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {importResults
                    ? `${importResults.filter((r) => r.ok).length}/${importResults.length} file(s) imported.`
                    : ""}
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>

          {importResults && (
            <div className="max-h-[50vh] space-y-3 overflow-y-auto pr-1 text-sm">
              <p className="font-medium">Per file</p>
              <ul className="space-y-2">
                {importResults.map((result) => (
                  <li
                    key={result.filename}
                    className={cn(
                      "rounded-md border p-2.5 text-xs leading-relaxed",
                      fileStatusClass(result.ok ? "done" : "error"),
                    )}
                  >
                    {formatResultLine(result)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter>
            <Button onClick={resetDialog}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
