import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  downloadJson,
  ImportExportBar,
} from "@/components/shared/ImportExportBar";
import {
  CATEGORY_FILE_NAMES,
  CATEGORY_LABELS,
  type CategoryType,
} from "@/domain/schemas";
import { EntityComponentDefsSection } from "@/components/shared/EntityComponentDefsSection";
import { parseCategoryImport } from "@/features/import-export/parseImport";
import { useAppStore } from "@/store/appStore";

const CATEGORY_TYPES: CategoryType[] = [
  "items",
  "workers",
  "buildings",
  "recipes",
  "entities",
];

function CategoryColumn({ type }: { type: CategoryType }) {
  const categories = useAppStore((s) => s.categories[type]);
  const addCategory = useAppStore((s) => s.addCategory);
  const removeCategory = useAppStore((s) => s.removeCategory);
  const setCategories = useAppStore((s) => s.setCategories);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const label = CATEGORY_LABELS[type];

  const handleAdd = () => {
    if (!input.trim()) return;
    if (categories.includes(input.trim())) {
      setError("Category already exists.");
      return;
    }
    addCategory(type, input);
    setInput("");
    setError(null);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{label} categories</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input
            placeholder={`New ${label.toLowerCase()} category`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Button onClick={handleAdd}>Add</Button>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <ScrollArea className="h-48 rounded-md border">
          {categories.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">No categories yet.</p>
          ) : (
            <ul className="p-2 space-y-1">
              {categories.map((cat) => (
                <li
                  key={cat}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <span>{cat}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    onClick={() => removeCategory(type, cat)}
                    aria-label={`Delete ${cat}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
        <ImportExportBar
          exportLabel={`Download ${label}s`}
          importLabel={`Load ${label}s`}
          onExport={() =>
            downloadJson(CATEGORY_FILE_NAMES[type], categories)
          }
          onImport={(data) => {
            const parsed = parseCategoryImport(data);
            if (!parsed.ok) {
              console.error(parsed.details ?? parsed.message);
              setError(parsed.message);
              return { ok: false, message: parsed.message };
            }
            setCategories(type, parsed.data);
            setError(null);
            return {
              ok: true,
              message: `Imported ${parsed.data.length} ${label.toLowerCase()} categories.`,
            };
          }}
        />
      </CardContent>
    </Card>
  );
}

export function CategoriesTab() {
  const entityComponentDefs = useAppStore((s) => s.entityComponentDefs);
  const addEntityComponentDef = useAppStore((s) => s.addEntityComponentDef);
  const removeEntityComponentDef = useAppStore((s) => s.removeEntityComponentDef);
  const setEntityComponentDefs = useAppStore((s) => s.setEntityComponentDefs);

  const exportAll = () => {
    const state = useAppStore.getState();
    for (const type of CATEGORY_TYPES) {
      downloadJson(CATEGORY_FILE_NAMES[type], state.categories[type]);
    }
    downloadJson("entity-components.json", {
      entityComponentDefs: state.entityComponentDefs,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Create category labels used when defining items, buildings, entities,
          and recipes.
        </p>
        <Button variant="outline" onClick={exportAll}>
          Download all categories
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        {CATEGORY_TYPES.map((type) => (
          <CategoryColumn key={type} type={type} />
        ))}
      </div>
      <EntityComponentDefsSection
        defs={entityComponentDefs}
        onAdd={addEntityComponentDef}
        onRemove={removeEntityComponentDef}
        onReplace={setEntityComponentDefs}
      />
    </div>
  );
}
