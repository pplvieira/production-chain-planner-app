import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useToastStore } from "@/store/toastStore";

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 top-4 z-[9999] flex w-[min(100vw-2rem,36rem)] flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            "pointer-events-auto flex max-h-[min(80vh,32rem)] flex-col overflow-hidden rounded-lg border shadow-2xl",
            toast.type === "success"
              ? "border-emerald-500/50 bg-card text-foreground"
              : "border-destructive/50 bg-card text-foreground",
          )}
        >
          <div className="flex shrink-0 items-start gap-2 border-b border-border/60 px-4 py-2.5">
            <p className="flex-1 text-sm font-medium">
              {toast.type === "success" ? "Success" : "Error"}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-6 w-6 shrink-0 opacity-70 hover:opacity-100"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div
            className={cn(
              "px-4 py-3 text-sm leading-relaxed",
              toast.scrollable
                ? "min-h-0 flex-1 overflow-y-auto overscroll-contain whitespace-pre-wrap"
                : "whitespace-pre-wrap",
            )}
          >
            {toast.message}
          </div>
        </div>
      ))}
    </div>,
    document.body,
  );
}
