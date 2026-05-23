import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EntityList } from "@/components/shared/EntityList";
import {
  downloadJson,
  ImportExportBar,
} from "@/components/shared/ImportExportBar";
import { MasterDetailLayout } from "@/components/shared/MasterDetailLayout";
import {
  SearchableMultiSelect,
  SearchableSelect,
} from "@/components/shared/SearchableSelect";
import {
  buildingSchema,
  type Building,
} from "@/domain/schemas";
import { parseBuildingsImport } from "@/features/import-export/parseImport";
import { generateId } from "@/lib/utils";
import {
  createDefaultBuilding,
  useAppStore,
} from "@/store/appStore";

export function BuildingsTab() {
  const buildings = useAppStore((s) => s.buildings);
  const items = useAppStore((s) => s.items);
  const buildingCategories = useAppStore((s) => s.categories.buildings);
  const workerCategories = useAppStore((s) => s.categories.workers);
  const recipeCategories = useAppStore((s) => s.categories.recipes);
  const addBuilding = useAppStore((s) => s.addBuilding);
  const updateBuilding = useAppStore((s) => s.updateBuilding);
  const removeBuilding = useAppStore((s) => s.removeBuilding);
  const setBuildings = useAppStore((s) => s.setBuildings);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Building | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId) {
      const b = buildings.find((x) => x.id === selectedId);
      setDraft(b ? structuredClone(b) : null);
    } else {
      setDraft(null);
    }
  }, [selectedId, buildings]);

  const itemOptions = items.map((i) => ({
    value: i.id,
    label: i.ticker ? `${i.name} (${i.ticker})` : i.name || i.id,
  }));

  const handleAdd = () => {
    const building = createDefaultBuilding(generateId());
    addBuilding(building);
    setSelectedId(building.id);
    setStatus("New building created.");
  };

  const handleSave = () => {
    if (!draft) return;
    const normalized = {
      ...draft,
      ticker: draft.ticker.toUpperCase().slice(0, 3),
    };
    const duplicateTicker = buildings.some(
      (b) =>
        b.id !== normalized.id &&
        b.ticker.toUpperCase() === normalized.ticker &&
        normalized.ticker.length === 3,
    );
    const parsed = buildingSchema.safeParse(normalized);
    if (!parsed.success) {
      setErrors(parsed.error.errors.map((e) => e.message));
      return;
    }
    if (duplicateTicker) {
      setErrors(["Ticker must be unique among buildings."]);
      return;
    }
    updateBuilding(parsed.data);
    setErrors([]);
    setStatus("Building saved.");
  };

  const handleDelete = () => {
    if (!draft) return;
    removeBuilding(draft.id);
    setSelectedId(null);
    setStatus("Building deleted.");
  };

  const updateDraft = (patch: Partial<Building>) => {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
  };

  return (
    <div className="space-y-4">
      {status && <p className="text-sm text-muted-foreground">{status}</p>}
      <MasterDetailLayout
        list={
          <EntityList
            title="Buildings"
            items={buildings.map((b) => ({
              id: b.id,
              label: b.name || "Untitled",
              sublabel: b.ticker || b.category || undefined,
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
                <CardTitle>Edit building</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input
                      value={draft.name}
                      onChange={(e) => updateDraft({ name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Ticker (3 letters)</Label>
                    <Input
                      maxLength={3}
                      value={draft.ticker}
                      onChange={(e) =>
                        updateDraft({
                          ticker: e.target.value.toUpperCase(),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label>Description</Label>
                    <Textarea
                      value={draft.description}
                      onChange={(e) =>
                        updateDraft({ description: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <SearchableSelect
                      options={buildingCategories.map((c) => ({
                        value: c,
                        label: c,
                      }))}
                      value={draft.category}
                      onChange={(v) => updateDraft({ category: v })}
                      placeholder="Select category"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Crafting speed</Label>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={draft.craftingSpeed}
                      onChange={(e) =>
                        updateDraft({
                          craftingSpeed: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Storage weight</Label>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={draft.storageWeight}
                      onChange={(e) =>
                        updateDraft({
                          storageWeight: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Storage volume</Label>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={draft.storageVolume}
                      onChange={(e) =>
                        updateDraft({
                          storageVolume: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label>Recipes enabled (categories)</Label>
                    <SearchableMultiSelect
                      options={recipeCategories.map((c) => ({
                        value: c,
                        label: c,
                      }))}
                      values={draft.recipesEnabled}
                      onChange={(v) => updateDraft({ recipesEnabled: v })}
                      placeholder="Select recipe categories"
                    />
                  </div>
                </div>

                <div className="space-y-2 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label>Building cost</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateDraft({
                          buildingCost: [
                            ...draft.buildingCost,
                            { itemId: "", amount: 1 },
                          ],
                        })
                      }
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add
                    </Button>
                  </div>
                  {draft.buildingCost.map((cost, idx) => (
                    <div key={idx} className="flex gap-2 items-end">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Item</Label>
                        <SearchableSelect
                          options={itemOptions}
                          value={cost.itemId}
                          onChange={(v) => {
                            const next = [...draft.buildingCost];
                            next[idx] = { ...next[idx], itemId: v };
                            updateDraft({ buildingCost: next });
                          }}
                          placeholder="Select item"
                          emptyText="No items. Add some in the Items tab."
                        />
                      </div>
                      <div className="w-24 space-y-1">
                        <Label className="text-xs">Amount</Label>
                        <Input
                          type="number"
                          min={1}
                          value={cost.amount}
                          onChange={(e) => {
                            const next = [...draft.buildingCost];
                            next[idx] = {
                              ...next[idx],
                              amount: Number(e.target.value),
                            };
                            updateDraft({ buildingCost: next });
                          }}
                        />
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          updateDraft({
                            buildingCost: draft.buildingCost.filter(
                              (_, i) => i !== idx,
                            ),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label>Workforce</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateDraft({
                          workforce: [
                            ...draft.workforce,
                            { workerCategory: "", amount: 1 },
                          ],
                        })
                      }
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add
                    </Button>
                  </div>
                  {draft.workforce.map((wf, idx) => (
                    <div key={idx} className="flex gap-2 items-end">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Worker category</Label>
                        <SearchableSelect
                          options={workerCategories.map((c) => ({
                            value: c,
                            label: c,
                          }))}
                          value={wf.workerCategory}
                          onChange={(v) => {
                            const next = [...draft.workforce];
                            next[idx] = { ...next[idx], workerCategory: v };
                            updateDraft({ workforce: next });
                          }}
                          placeholder="Select worker category"
                        />
                      </div>
                      <div className="w-24 space-y-1">
                        <Label className="text-xs">Amount</Label>
                        <Input
                          type="number"
                          min={1}
                          value={wf.amount}
                          onChange={(e) => {
                            const next = [...draft.workforce];
                            next[idx] = {
                              ...next[idx],
                              amount: Number(e.target.value),
                            };
                            updateDraft({ workforce: next });
                          }}
                        />
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          updateDraft({
                            workforce: draft.workforce.filter(
                              (_, i) => i !== idx,
                            ),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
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
                    Delete building
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Select a building or create a new one.
              </CardContent>
            </Card>
          )
        }
      />

      <ImportExportBar
        exportLabel="Download buildings.json"
        importLabel="Load buildings.json"
        onExport={() => downloadJson("buildings.json", { buildings })}
        onImport={(data) => {
          const parsed = parseBuildingsImport(data);
          if (!parsed.ok) {
            console.error(parsed.details ?? parsed.message);
            setStatus(parsed.message);
            return { ok: false, message: parsed.message };
          }
          setBuildings(parsed.data.buildings);
          setSelectedId(null);
          setStatus(null);
          return {
            ok: true,
            message: `Imported ${parsed.data.buildings.length} buildings.`,
          };
        }}
      />
    </div>
  );
}
