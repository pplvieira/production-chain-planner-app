import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EntityComponentDefsSection } from "@/components/shared/EntityComponentDefsSection";
import { EntityList } from "@/components/shared/EntityList";
import {
  downloadJson,
  ImportExportBar,
} from "@/components/shared/ImportExportBar";
import { MasterDetailLayout } from "@/components/shared/MasterDetailLayout";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import {
  entitySchema,
  isNumericalComponent,
  type Entity,
  type EntityComponentDef,
} from "@/domain/schemas";
import { parseEntitiesImport } from "@/features/import-export/parseImport";
import { generateId } from "@/lib/utils";
import { createDefaultEntity, useAppStore } from "@/store/appStore";

function mergeEntityComponentDefs(
  existing: EntityComponentDef[],
  incoming: EntityComponentDef[],
): EntityComponentDef[] {
  const keys = new Set(existing.map((d) => d.key));
  return [...existing, ...incoming.filter((d) => !keys.has(d.key))];
}

export function EntitiesTab() {
  const entities = useAppStore((s) => s.entities);
  const entityCategories = useAppStore((s) => s.categories.entities);
  const entityComponentDefs = useAppStore((s) => s.entityComponentDefs);
  const addEntity = useAppStore((s) => s.addEntity);
  const updateEntity = useAppStore((s) => s.updateEntity);
  const removeEntity = useAppStore((s) => s.removeEntity);
  const setEntities = useAppStore((s) => s.setEntities);
  const addEntityComponentDef = useAppStore((s) => s.addEntityComponentDef);
  const removeEntityComponentDef = useAppStore((s) => s.removeEntityComponentDef);
  const setEntityComponentDefs = useAppStore((s) => s.setEntityComponentDefs);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Entity | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId) {
      const entity = entities.find((e) => e.id === selectedId);
      setDraft(
        entity
          ? { ...entity, componentValues: { ...entity.componentValues } }
          : null,
      );
    } else {
      setDraft(null);
    }
  }, [selectedId, entities]);

  const categoryOptions = entityCategories.map((c) => ({
    value: c,
    label: c,
  }));

  const handleAdd = () => {
    const entity = createDefaultEntity(generateId());
    addEntity(entity);
    setSelectedId(entity.id);
    setStatus("New entity created.");
  };

  const handleSave = () => {
    if (!draft) return;
    const parsed = entitySchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(parsed.error.errors.map((e) => e.message));
      return;
    }
    updateEntity(parsed.data);
    setErrors([]);
    setStatus("Entity saved.");
  };

  const handleDelete = () => {
    if (!draft) return;
    removeEntity(draft.id);
    setSelectedId(null);
    setDraft(null);
    setStatus("Entity deleted.");
  };

  const updateDraft = <K extends keyof Entity>(key: K, value: Entity[K]) => {
    if (!draft) return;
    setDraft({ ...draft, [key]: value });
  };

  const updateComponentValue = (
    key: string,
    value: number | boolean | undefined,
  ) => {
    if (!draft) return;
    const next = { ...draft.componentValues };
    if (value === undefined) {
      delete next[key];
    } else {
      next[key] = value;
    }
    setDraft({ ...draft, componentValues: next });
  };

  return (
    <div className="space-y-4">
      {status && (
        <p className="text-sm text-muted-foreground" role="status">
          {status}
        </p>
      )}
      <MasterDetailLayout
        list={
          <EntityList
            title="Entities"
            items={entities.map((e) => ({
              id: e.id,
              label: e.name || "Untitled",
              sublabel: e.category || undefined,
            }))}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAdd={handleAdd}
          />
        }
        detail={
          draft ? (
            <Card>
              <CardHeader>
                <CardTitle>Edit entity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="entity-name">Name</Label>
                    <Input
                      id="entity-name"
                      value={draft.name}
                      onChange={(e) => updateDraft("name", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="entity-desc">Description</Label>
                    <Textarea
                      id="entity-desc"
                      value={draft.description}
                      onChange={(e) =>
                        updateDraft("description", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <SearchableSelect
                      options={categoryOptions}
                      value={draft.category}
                      onChange={(v) => updateDraft("category", v)}
                      placeholder="Select category"
                      emptyText="No categories. Add some in the Categories tab."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="entity-volume">Volume (L)</Label>
                    <Input
                      id="entity-volume"
                      type="number"
                      min={0}
                      step="any"
                      value={draft.volume}
                      onChange={(e) =>
                        updateDraft("volume", Number(e.target.value))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="entity-weight">Weight (kg)</Label>
                    <Input
                      id="entity-weight"
                      type="number"
                      min={0}
                      step="any"
                      value={draft.weight}
                      onChange={(e) =>
                        updateDraft("weight", Number(e.target.value))
                      }
                    />
                  </div>
                </div>

                {entityComponentDefs.length > 0 && (
                  <div className="space-y-3 border-t pt-4">
                    <h4 className="text-sm font-medium">Components</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {entityComponentDefs.map((def) => {
                        const current = draft.componentValues[def.key];
                        const value =
                          current !== undefined ? current : def.defaultValue;
                        return (
                          <div key={def.key} className="space-y-2">
                            <Label>
                              {def.key}
                              <span className="ml-1 text-xs text-muted-foreground">
                                ({def.type})
                              </span>
                            </Label>
                            {isNumericalComponent(def) ? (
                              <Input
                                type="number"
                                min={def.min}
                                max={def.max}
                                step="any"
                                value={typeof value === "number" ? value : ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === "") {
                                    updateComponentValue(def.key, undefined);
                                  } else {
                                    updateComponentValue(
                                      def.key,
                                      Number(raw),
                                    );
                                  }
                                }}
                              />
                            ) : (
                              <div className="flex items-center gap-2 pt-2">
                                <Checkbox
                                  checked={value === true}
                                  onCheckedChange={(v) =>
                                    updateComponentValue(def.key, v === true)
                                  }
                                />
                                <span className="text-sm text-muted-foreground">
                                  {String(value)}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <EntityComponentDefsSection
                  defs={entityComponentDefs}
                  onAdd={addEntityComponentDef}
                  onRemove={removeEntityComponentDef}
                  onReplace={setEntityComponentDefs}
                />

                {errors.length > 0 && (
                  <ul className="text-sm text-destructive space-y-1">
                    {errors.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap gap-2 border-t pt-4">
                  <Button onClick={handleSave}>Save changes</Button>
                  <Button variant="destructive" onClick={handleDelete}>
                    Delete entity
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Select an entity from the list or create a new one.
              </CardContent>
            </Card>
          )
        }
      />

      <ImportExportBar
        exportLabel="Download entities.json"
        importLabel="Load entities.json"
        onExport={() =>
          downloadJson("entities.json", {
            entityComponentDefs,
            entities,
          })
        }
        onImport={(data) => {
          const parsed = parseEntitiesImport(data);
          if (!parsed.ok) {
            console.error(parsed.details ?? parsed.message);
            setStatus(parsed.message);
            return { ok: false, message: parsed.message };
          }
          const mergedDefs = mergeEntityComponentDefs(
            entityComponentDefs,
            parsed.data.entityComponentDefs,
          );
          setEntities(parsed.data.entities, mergedDefs);
          setSelectedId(null);
          setStatus(null);
          return {
            ok: true,
            message: `Imported ${parsed.data.entities.length} entities.`,
          };
        }}
      />
    </div>
  );
}
