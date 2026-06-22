import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DataTypeKey } from "@/features/import-export/dataTypes";
import {
  DEFAULT_IMPORT_RESOLUTION,
  formatConflictStatsLine,
  type DuplicatePolicy,
  type ImportConflictAnalysis,
  type ImportFileMode,
  type ImportFileResolution,
} from "@/features/import-export/importConflict";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight } from "lucide-react";

export type ImportConflictFileEntry = {
  filename: string;
  status: "ready" | "skipped" | "failed";
  dataType?: DataTypeKey;
  label?: string;
  message: string;
  conflict?: ImportConflictAnalysis;
  formatLabel?: string;
};

export type ImportConflictSession = {
  files: ImportConflictFileEntry[];
  totalFilesRead: number;
  ok: boolean;
  message: string;
};

type ImportConflictDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: ImportConflictSession | null;
  onConfirm: (resolutions: Map<string, ImportFileResolution>) => void;
  confirmLabel?: string;
};

function TogglePair<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((option) => (
        <Button
          key={option.value}
          type="button"
          size="sm"
          variant={value === option.value ? "default" : "outline"}
          className="h-7 px-2 text-xs"
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

function DuplicateDetails({ conflict }: { conflict: ImportConflictAnalysis }) {
  const [expanded, setExpanded] = useState(false);
  const { duplicates } = conflict;

  if (duplicates.length === 0) return null;

  const visible = expanded ? duplicates : duplicates.slice(0, 5);
  const hiddenCount = duplicates.length - 5;

  return (
    <div className="mt-2 space-y-1">
      <button
        type="button"
        className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
        onClick={() => setExpanded((v) => !v)}
      >
        {expanded ? (
          <ChevronDown className="h-3 w-3" />
        ) : (
          <ChevronRight className="h-3 w-3" />
        )}
        {duplicates.length} duplicate(s)
      </button>
      {expanded || hiddenCount <= 0 ? (
        <ul className="space-y-0.5 pl-4 text-[11px] text-muted-foreground">
          {visible.map((row, index) => (
            <li key={`${row.matchField}-${row.matchValue}-${index}`}>
              {row.matchField} &quot;{row.matchValue}&quot;: {row.existingLabel}{" "}
              → {row.incomingLabel}
            </li>
          ))}
          {!expanded && hiddenCount > 0 && (
            <li className="italic">and {hiddenCount} more…</li>
          )}
        </ul>
      ) : null}
    </div>
  );
}

function fileStatusClass(status: ImportConflictFileEntry["status"]): string {
  switch (status) {
    case "ready":
      return "border-emerald-500/30 bg-emerald-500/10";
    case "failed":
      return "border-destructive/40 bg-destructive/10";
    case "skipped":
      return "border-amber-500/30 bg-amber-500/10";
  }
}

export function ImportConflictDialog({
  open,
  onOpenChange,
  session,
  onConfirm,
  confirmLabel,
}: ImportConflictDialogProps) {
  const [resolutions, setResolutions] = useState<
    Map<string, ImportFileResolution>
  >(new Map());

  useEffect(() => {
    if (!session) return;
    const next = new Map<string, ImportFileResolution>();
    for (const file of session.files) {
      if (file.status === "ready") {
        next.set(file.filename, { ...DEFAULT_IMPORT_RESOLUTION });
      }
    }
    setResolutions(next);
  }, [session]);

  const readyCount = session?.files.filter((f) => f.status === "ready").length ?? 0;

  const setFileResolution = useCallback(
    (
      filename: string,
      patch: Partial<ImportFileResolution>,
    ) => {
      setResolutions((prev) => {
        const next = new Map(prev);
        const current = next.get(filename) ?? { ...DEFAULT_IMPORT_RESOLUTION };
        next.set(filename, { ...current, ...patch });
        return next;
      });
    },
    [],
  );

  const handleConfirm = () => {
    onConfirm(resolutions);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import conflict review</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-1 pt-1">
              <p className="text-sm text-foreground">
                {session?.message ??
                  "Review how each file should merge with existing app data."}
              </p>
              {session && (
                <p className="text-xs text-muted-foreground">
                  {session.totalFilesRead} file(s) · {readyCount} importable
                </p>
              )}
            </div>
          </DialogDescription>
        </DialogHeader>

        {session && (
          <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
            {session.files.map((file) => {
              const resolution =
                resolutions.get(file.filename) ?? DEFAULT_IMPORT_RESOLUTION;
              const isReady = file.status === "ready";
              const showOnlyInApp =
                isReady &&
                resolution.mode === "merge" &&
                file.conflict &&
                file.conflict.onlyInExistingCount > 0;

              return (
                <div
                  key={file.filename}
                  className={cn(
                    "rounded-md border p-3 text-xs leading-relaxed",
                    fileStatusClass(file.status),
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground">
                        {file.status === "ready" && "✓ "}
                        {file.status === "failed" && "✗ "}
                        {file.status === "skipped" && "○ "}
                        {file.filename}
                        {file.label ? ` — ${file.label}` : ""}
                      </p>
                      {file.formatLabel && (
                        <p className="text-[11px] text-muted-foreground">
                          {file.formatLabel}
                        </p>
                      )}
                    </div>
                  </div>

                  {file.status !== "ready" && (
                    <p className="mt-1 text-muted-foreground">{file.message}</p>
                  )}

                  {isReady && file.conflict && (
                    <>
                      <p className="mt-2 text-muted-foreground">
                        {formatConflictStatsLine(file.conflict)}
                        {showOnlyInApp
                          ? ""
                          : resolution.mode === "replace"
                            ? " · Replace removes only-in-app records"
                            : ""}
                      </p>
                      {file.conflict.duplicates.length > 0 && (
                        <DuplicateDetails conflict={file.conflict} />
                      )}
                    </>
                  )}

                  {isReady && (
                    <div className="mt-3 space-y-2 border-t border-border/50 pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-24 shrink-0 text-muted-foreground">
                          Mode
                        </span>
                        <TogglePair<ImportFileMode>
                          value={resolution.mode}
                          options={[
                            { value: "merge", label: "Merge" },
                            { value: "replace", label: "Replace" },
                          ]}
                          onChange={(mode) =>
                            setFileResolution(file.filename, { mode })
                          }
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-24 shrink-0 text-muted-foreground">
                          On duplicates
                        </span>
                        <TogglePair<DuplicatePolicy>
                          value={resolution.duplicatePolicy}
                          options={[
                            { value: "keepExisting", label: "Keep existing" },
                            { value: "keepIncoming", label: "Keep incoming" },
                          ]}
                          onChange={(duplicatePolicy) =>
                            setFileResolution(file.filename, {
                              duplicatePolicy,
                            })
                          }
                          disabled={resolution.mode === "replace"}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {readyCount > 0 && (
            <Button onClick={handleConfirm}>
              {confirmLabel ?? `Confirm import (${readyCount} file(s))`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
