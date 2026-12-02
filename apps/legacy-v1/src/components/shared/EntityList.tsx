import { Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export interface EntityListItem {
  id: string;
  label: string;
  sublabel?: string;
}

interface EntityListProps {
  title: string;
  items: EntityListItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDelete?: (id: string) => void;
  emptyMessage?: string;
  footer?: ReactNode;
}

export function EntityList({
  title,
  items,
  selectedId,
  onSelect,
  onAdd,
  onDelete,
  emptyMessage = "No entries yet.",
  footer,
}: EntityListProps) {
  return (
    <div className="rounded-lg border bg-card">
      <div className="flex items-center justify-between border-b p-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <Button size="icon" variant="outline" onClick={onAdd} aria-label="Add">
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      <ScrollArea className="h-[min(60vh,480px)]">
        {items.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{emptyMessage}</p>
        ) : (
          <ul className="p-2 space-y-1">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                    selectedId === item.id && "bg-accent ring-1 ring-ring",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {item.label || "Untitled"}
                    </span>
                    {item.sublabel && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {item.sublabel}
                      </span>
                    )}
                  </span>
                  {onDelete && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="ml-2 h-7 w-7 shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id);
                      }}
                      aria-label="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
      {footer}
    </div>
  );
}
