import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, downloadJson, parseJsonFile } from "@/lib/utils";

export type ImportResult = { ok: boolean; message: string };

interface ImportExportBarProps {
  exportLabel: string;
  importLabel: string;
  onExport: () => void;
  onImport: (data: unknown) => ImportResult;
  onImportError?: (message: string) => void;
}

export function ImportExportBar({
  exportLabel,
  importLabel,
  onExport,
  onImport,
  onImportError,
}: ImportExportBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pendingData, setPendingData] = useState<unknown>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 5000);
    return () => clearTimeout(timer);
  }, [banner]);

  const showBanner = useCallback((type: "success" | "error", message: string) => {
    setBanner({ type, message });
  }, []);

  const handleFile = useCallback(
    async (file: File) => {
      try {
        const data = await parseJsonFile(file);
        setPendingData(data);
        setConfirmOpen(true);
      } catch {
        const msg = "Invalid JSON file.";
        showBanner("error", msg);
        onImportError?.(msg);
      }
    },
    [onImportError, showBanner],
  );

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  };

  const confirmImport = () => {
    if (pendingData !== null) {
      const result = onImport(pendingData);
      if (result.ok) {
        showBanner("success", result.message);
      } else {
        console.error("Import failed:", result.message);
        showBanner("error", result.message);
      }
      setPendingData(null);
    }
    setConfirmOpen(false);
  };

  return (
    <>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onExport}>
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
        {banner && (
          <p
            role="status"
            className={cn(
              "rounded-md px-3 py-2 text-sm",
              banner.type === "success"
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-destructive/15 text-destructive",
            )}
          >
            {banner.message}
          </p>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Overwrite existing data?</DialogTitle>
            <DialogDescription>
              This will replace the current saved data with the imported file.
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmImport}>Overwrite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export { downloadJson };
