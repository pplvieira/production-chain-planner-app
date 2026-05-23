import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EntityList } from "@/components/shared/EntityList";
import {
  downloadJson,
  ImportExportBar,
} from "@/components/shared/ImportExportBar";
import { MasterDetailLayout } from "@/components/shared/MasterDetailLayout";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import {
  FIELD_TYPES,
  itemSchema,
  type CustomFieldDef,
  type FieldType,
  type Item,
} from "@/domain/schemas";
import { parseItemsImport } from "@/features/import-export/parseImport";
import { generateId } from "@/lib/utils";
import {
  createDefaultItem,
  useAppStore,
} from "@/store/appStore";

function mergeCustomFieldDefs(
  existing: CustomFieldDef[],
  incoming: CustomFieldDef[],
): CustomFieldDef[] {
  const keys = new Set(existing.map((d) => d.key));
  return [...existing, ...incoming.filter((d) => !keys.has(d.key))];
}

export function ItemsTab() {
  const items = useAppStore((s) => s.items);
  const itemCategories = useAppStore((s) => s.categories.items);
  const customFieldDefs = useAppStore((s) => s.customFieldDefs);
  const addItem = useAppStore((s) => s.addItem);
  const updateItem = useAppStore((s) => s.updateItem);
  const removeItem = useAppStore((s) => s.removeItem);
  const setItems = useAppStore((s) => s.setItems);
  const addCustomFieldDef = useAppStore((s) => s.addCustomFieldDef);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Item | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [newFieldKey, setNewFieldKey] = useState("");
  const [newFieldType, setNewFieldType] = useState<FieldType>("string");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId) {
      const item = items.find((i) => i.id === selectedId);
      setDraft(item ? { ...item, customFields: { ...item.customFields } } : null);
    } else {
      setDraft(null);
    }
  }, [selectedId, items]);

  const categoryOptions = itemCategories.map((c) => ({
    value: c,
    label: c,
  }));

  const handleAdd = () => {
    const item = createDefaultItem(generateId());
    addItem(item);
    setSelectedId(item.id);
    setStatus("New item created.");
  };

  const handleSave = () => {
    if (!draft) return;
    const normalized = {
      ...draft,
      ticker: draft.ticker.toUpperCase().slice(0, 3),
    };
    const duplicateTicker = items.some(
      (i) =>
        i.id !== normalized.id &&
        i.ticker.toUpperCase() === normalized.ticker &&
        normalized.ticker.length === 3,
    );
    const parsed = itemSchema.safeParse(normalized);
    if (!parsed.success) {
      setErrors(parsed.error.errors.map((e) => e.message));
      return;
    }
    if (duplicateTicker) {
      setErrors(["Ticker must be unique among items."]);
      return;
    }
    updateItem(parsed.data);
    setErrors([]);
    setStatus("Item saved.");
  };

  const handleDelete = () => {
    if (!draft) return;
    removeItem(draft.id);
    setSelectedId(null);
    setDraft(null);
    setStatus("Item deleted.");
  };

  const updateDraft = <K extends keyof Item>(key: K, value: Item[K]) => {
    if (!draft) return;
    setDraft({ ...draft, [key]: value });
  };

  const updateCustomField = (key: string, value: string | number | boolean | null) => {
    if (!draft) return;
    setDraft({
      ...draft,
      customFields: { ...draft.customFields, [key]: value },
    });
  };

  const handleAddCustomField = () => {
    const key = newFieldKey.trim();
    if (!key) return;
    if (customFieldDefs.some((d) => d.key === key)) {
      setErrors(["Custom field key already exists."]);
      return;
    }
    const def: CustomFieldDef = { key, type: newFieldType };
    addCustomFieldDef(def);
    setNewFieldKey("");
    setErrors([]);
    setStatus(`Custom field "${key}" added for all items.`);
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
            title="Items"
            items={items.map((i) => ({
              id: i.id,
              label: i.name || "Untitled",
              sublabel: i.ticker || undefined,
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
                <CardTitle>Edit item</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="item-name">Name</Label>
                    <Input
                      id="item-name"
                      value={draft.name}
                      onChange={(e) => updateDraft("name", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="item-ticker">Ticker (3 letters)</Label>
                    <Input
                      id="item-ticker"
                      maxLength={3}
                      value={draft.ticker}
                      onChange={(e) =>
                        updateDraft("ticker", e.target.value.toUpperCase())
                      }
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="item-desc">Description</Label>
                    <Textarea
                      id="item-desc"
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
                    <Label htmlFor="item-volume">Volume (L)</Label>
                    <Input
                      id="item-volume"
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
                    <Label htmlFor="item-weight">Weight (kg)</Label>
                    <Input
                      id="item-weight"
                      type="number"
                      min={0}
                      step="any"
                      value={draft.weight}
                      onChange={(e) =>
                        updateDraft("weight", Number(e.target.value))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="item-spoil">Spoil days</Label>
                    <Input
                      id="item-spoil"
                      type="number"
                      min={0}
                      value={draft.spoilDays}
                      onChange={(e) =>
                        updateDraft("spoilDays", Number(e.target.value))
                      }
                    />
                  </div>
                  <div className="flex items-center gap-6 pt-6">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="item-durable"
                        checked={draft.durable}
                        onCheckedChange={(v) =>
                          updateDraft("durable", v === true)
                        }
                      />
                      <Label htmlFor="item-durable">Durable</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="item-liquid"
                        checked={draft.liquid}
                        onCheckedChange={(v) =>
                          updateDraft("liquid", v === true)
                        }
                      />
                      <Label htmlFor="item-liquid">Liquid</Label>
                    </div>
                  </div>
                </div>

                {customFieldDefs.length > 0 && (
                  <div className="space-y-3 border-t pt-4">
                    <h4 className="text-sm font-medium">Custom fields</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {customFieldDefs.map((def) => (
                        <div key={def.key} className="space-y-2">
                          <Label>{def.key}</Label>
                          {def.type === "boolean" ? (
                            <div className="flex items-center gap-2 pt-2">
                              <Checkbox
                                checked={
                                  draft.customFields[def.key] === true
                                }
                                onCheckedChange={(v) =>
                                  updateCustomField(def.key, v === true)
                                }
                              />
                              <span className="text-sm text-muted-foreground">
                                {String(draft.customFields[def.key] ?? false)}
                              </span>
                            </div>
                          ) : (
                            <Input
                              type={
                                def.type === "string"
                                  ? "text"
                                  : def.type === "int"
                                    ? "number"
                                    : "number"
                              }
                              step={def.type === "int" ? 1 : "any"}
                              value={
                                draft.customFields[def.key] != null
                                  ? String(draft.customFields[def.key])
                                  : ""
                              }
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (def.type === "string") {
                                  updateCustomField(def.key, raw);
                                } else if (def.type === "int") {
                                  updateCustomField(
                                    def.key,
                                    raw === "" ? null : parseInt(raw, 10),
                                  );
                                } else {
                                  updateCustomField(
                                    def.key,
                                    raw === "" ? null : parseFloat(raw),
                                  );
                                }
                              }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2 border-t pt-4">
                  <Label>Add custom field (all items)</Label>
                  <div className="flex flex-wrap gap-2">
                    <Input
                      placeholder="Field name"
                      value={newFieldKey}
                      onChange={(e) => setNewFieldKey(e.target.value)}
                      className="max-w-xs"
                    />
                    <SearchableSelect
                      options={FIELD_TYPES.map((t) => ({
                        value: t,
                        label: t,
                      }))}
                      value={newFieldType}
                      onChange={(v) => setNewFieldType(v as FieldType)}
                      placeholder="Type"
                    />
                    <Button variant="secondary" onClick={handleAddCustomField}>
                      Add field
                    </Button>
                  </div>
                </div>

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
                    Delete item
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Select an item from the list or create a new one.
              </CardContent>
            </Card>
          )
        }
      />

      <ImportExportBar
        exportLabel="Download items.json"
        importLabel="Load items.json"
        onExport={() =>
          downloadJson("items.json", {
            customFieldDefs,
            items,
          })
        }
        onImport={(data) => {
          const parsed = parseItemsImport(data);
          if (!parsed.ok) {
            console.error(parsed.details ?? parsed.message);
            setStatus(parsed.message);
            return { ok: false, message: parsed.message };
          }
          const mergedDefs = mergeCustomFieldDefs(
            customFieldDefs,
            parsed.data.customFieldDefs,
          );
          setItems(parsed.data.items, mergedDefs);
          setSelectedId(null);
          setStatus(null);
          return {
            ok: true,
            message: `Imported ${parsed.data.items.length} items.`,
          };
        }}
      />
    </div>
  );
}
