import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  downloadJson,
  ImportExportBar,
} from "@/components/shared/ImportExportBar";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import {
  ENTITY_COMPONENT_TYPES,
  type EntityComponentDef,
  type EntityComponentType,
} from "@/domain/schemas";
import { parseEntityComponentDefsImport } from "@/features/import-export/parseImport";

interface EntityComponentDefsSectionProps {
  defs: EntityComponentDef[];
  onAdd: (def: EntityComponentDef) => void;
  onRemove: (key: string) => void;
  onReplace: (defs: EntityComponentDef[]) => void;
}

export function EntityComponentDefsSection({
  defs,
  onAdd,
  onRemove,
  onReplace,
}: EntityComponentDefsSectionProps) {
  const [key, setKey] = useState("");
  const [type, setType] = useState<EntityComponentType>("numerical");
  const [defaultNum, setDefaultNum] = useState(0);
  const [min, setMin] = useState(0);
  const [max, setMax] = useState(100);
  const [defaultBool, setDefaultBool] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = () => {
    const trimmed = key.trim();
    if (!trimmed) return;
    if (defs.some((d) => d.key === trimmed)) {
      setError("Component key already exists.");
      return;
    }
    if (type === "numerical" && min > max) {
      setError("Min must be <= max.");
      return;
    }

    const def: EntityComponentDef =
      type === "numerical"
        ? { key: trimmed, type, defaultValue: defaultNum, min, max }
        : { key: trimmed, type, defaultValue: defaultBool };

    onAdd(def);
    setKey("");
    setError(null);
  };

  const mergeDefs = (
    existing: EntityComponentDef[],
    incoming: EntityComponentDef[],
  ): EntityComponentDef[] => {
    const keys = new Set(existing.map((d) => d.key));
    return [...existing, ...incoming.filter((d) => !keys.has(d.key))];
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Entity components</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Define reusable component schemas (HP, growth stage, flags) used by
          entities and advanced recipes.
        </p>
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Component key"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="max-w-xs"
          />
          <SearchableSelect
            options={ENTITY_COMPONENT_TYPES.map((t) => ({ value: t, label: t }))}
            value={type}
            onChange={(v) => setType(v as EntityComponentType)}
            placeholder="Type"
          />
          {type === "numerical" ? (
            <>
              <Input
                type="number"
                step="any"
                placeholder="Default"
                value={defaultNum}
                onChange={(e) => setDefaultNum(Number(e.target.value))}
                className="w-24"
              />
              <Input
                type="number"
                step="any"
                placeholder="Min"
                value={min}
                onChange={(e) => setMin(Number(e.target.value))}
                className="w-20"
              />
              <Input
                type="number"
                step="any"
                placeholder="Max"
                value={max}
                onChange={(e) => setMax(Number(e.target.value))}
                className="w-20"
              />
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Checkbox
                id="comp-default-bool"
                checked={defaultBool}
                onCheckedChange={(v) => setDefaultBool(v === true)}
              />
              <Label htmlFor="comp-default-bool">Default</Label>
            </div>
          )}
          <Button onClick={handleAdd}>Add</Button>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <ScrollArea className="h-40 rounded-md border">
          {defs.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">
              No entity components yet.
            </p>
          ) : (
            <ul className="p-2 space-y-1">
              {defs.map((def) => (
                <li
                  key={def.key}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <span>
                    <span className="font-medium">{def.key}</span>
                    <span className="ml-2 text-muted-foreground">
                      ({def.type}
                      {def.type === "numerical"
                        ? `, default ${def.defaultValue}, ${def.min}–${def.max}`
                        : `, default ${def.defaultValue}`}
                      )
                    </span>
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    onClick={() => onRemove(def.key)}
                    aria-label={`Delete ${def.key}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
        <ImportExportBar
          exportLabel="Download entity-components.json"
          importLabel="Load entity-components.json"
          onExport={() =>
            downloadJson("entity-components.json", {
              entityComponentDefs: defs,
            })
          }
          onImport={(data) => {
            const parsed = parseEntityComponentDefsImport(data);
            if (!parsed.ok) {
              setError(parsed.message);
              return { ok: false, message: parsed.message };
            }
            onReplace(mergeDefs(defs, parsed.data));
            setError(null);
            return {
              ok: true,
              message: `Imported ${parsed.data.length} entity components.`,
            };
          }}
        />
      </CardContent>
    </Card>
  );
}
