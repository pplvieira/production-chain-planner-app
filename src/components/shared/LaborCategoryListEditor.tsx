import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import type {
  LaborCategoryEntry,
  WorkerLaborCategoryEntry,
} from "@/domain/schemas";

type LaborEntry = LaborCategoryEntry | WorkerLaborCategoryEntry;

interface LaborCategoryListEditorProps {
  label: string;
  items: LaborEntry[];
  laborCategoryOptions: { value: string; label: string }[];
  onChange: (items: LaborEntry[]) => void;
  emptyText?: string;
  quantityKey?: "amount" | "proficiency";
  quantityLabel?: string;
  quantityMin?: number;
  quantityStep?: string;
}

export function LaborCategoryListEditor({
  label,
  items,
  laborCategoryOptions,
  onChange,
  emptyText = "None.",
  quantityKey = "amount",
  quantityLabel,
  quantityMin = 0,
  quantityStep = "1",
}: LaborCategoryListEditorProps) {
  const resolvedLabel =
    quantityLabel ?? (quantityKey === "proficiency" ? "Proficiency" : "Amount");

  const defaultEntry = (): LaborEntry =>
    quantityKey === "proficiency"
      ? { laborCategory: "", proficiency: 1 }
      : { laborCategory: "", amount: 1 };

  const readQuantity = (entry: LaborEntry): number => {
    if (quantityKey === "proficiency") {
      return "proficiency" in entry ? entry.proficiency : 1;
    }
    return "amount" in entry ? entry.amount : 1;
  };

  const writeQuantity = (entry: LaborEntry, value: number): LaborEntry => {
    if (quantityKey === "proficiency") {
      return { ...entry, proficiency: value };
    }
    return { ...entry, amount: value };
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onChange([...items, defaultEntry()])}
        >
          <Plus className="h-4 w-4 mr-1" /> Add
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        items.map((entry, idx) => (
          <div key={idx} className="flex gap-2 items-end">
            <div className="flex-1 space-y-1">
              <Label className="text-xs">Labor category</Label>
              <SearchableSelect
                options={laborCategoryOptions}
                value={entry.laborCategory}
                onChange={(v) => {
                  const next = [...items];
                  next[idx] = { ...next[idx], laborCategory: v };
                  onChange(next);
                }}
                placeholder="Select labor category"
                emptyText="No labor categories. Add some in the Categories tab."
              />
            </div>
            <div className="w-24 space-y-1">
              <Label className="text-xs">{resolvedLabel}</Label>
              <Input
                type="number"
                min={quantityMin}
                step={quantityStep}
                value={readQuantity(entry)}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = writeQuantity(next[idx], Number(e.target.value));
                  onChange(next);
                }}
              />
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))
      )}
    </div>
  );
}
