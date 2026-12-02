import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EntityList } from "@/components/shared/EntityList";
import { EntityIdFields } from "@/components/shared/EntityIdFields";
import {
  ImportExportBar,
} from "@/components/shared/ImportExportBar";
import { LaborCategoryListEditor } from "@/components/shared/LaborCategoryListEditor";
import { MasterDetailLayout } from "@/components/shared/MasterDetailLayout";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import { workerSchema, type Worker } from "@/domain/schemas";
import { downloadDataTypeExport } from "@/features/import-export/dataTypes";
import { ensureUniqueId, validateEntityId } from "@/lib/entityId";
import { createDefaultWorker, getAppStateSnapshot, useAppStore } from "@/store/appStore";

export function WorkersTab() {
  const workers = useAppStore((s) => s.workers);
  const items = useAppStore((s) => s.items);
  const laborCategories = useAppStore((s) => s.categories.labor);
  const addWorker = useAppStore((s) => s.addWorker);
  const updateWorker = useAppStore((s) => s.updateWorker);
  const removeWorker = useAppStore((s) => s.removeWorker);

  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Worker | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId) {
      const w = workers.find((x) => x.id === selectedId);
      if (w) {
        setDraft(structuredClone(w));
        setLoadedId(w.id);
      } else {
        setDraft(null);
        setLoadedId(null);
      }
    } else {
      setDraft(null);
      setLoadedId(null);
    }
  }, [selectedId, workers]);

  const itemOptions = items.map((i) => ({
    value: i.id,
    label: i.ticker ? `${i.name} (${i.ticker})` : i.name || i.id,
  }));

  const laborCategoryOptions = laborCategories.map((c) => ({
    value: c,
    label: c,
  }));

  const handleAdd = () => {
    const id = ensureUniqueId("untitled", workers.map((worker) => worker.id));
    const worker = createDefaultWorker(id);
    addWorker(worker);
    setSelectedId(worker.id);
    setStatus("New worker created.");
  };

  const handleSave = () => {
    if (!draft || !loadedId) return;
    const idError = validateEntityId(draft.id, workers, loadedId);
    if (idError) {
      setErrors([idError]);
      return;
    }
    const parsed = workerSchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(parsed.error.errors.map((e) => e.message));
      return;
    }
    updateWorker(loadedId, parsed.data);
    if (loadedId !== parsed.data.id) {
      setSelectedId(parsed.data.id);
    }
    setLoadedId(parsed.data.id);
    setErrors([]);
    setStatus("Worker saved.");
  };

  const handleDelete = () => {
    if (!draft) return;
    removeWorker(draft.id);
    setSelectedId(null);
    setStatus("Worker deleted.");
  };

  const updateDraft = (patch: Partial<Worker>) => {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
  };

  return (
    <div className="space-y-4">
      {status && <p className="text-sm text-muted-foreground">{status}</p>}
      <MasterDetailLayout
        list={
          <EntityList
            title="Workers"
            items={workers.map((w) => ({
              id: w.id,
              label: w.name || "Untitled",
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
                <CardTitle>Edit worker</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <EntityIdFields
                    draft={draft}
                    loadedId={loadedId ?? draft.id}
                    siblingIds={workers.map((worker) => worker.id)}
                    onChange={setDraft}
                  />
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
                    <Label>Working hours</Label>
                    <Input
                      type="number"
                      min={0.01}
                      step="any"
                      value={draft.workingHours}
                      onChange={(e) =>
                        updateDraft({ workingHours: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sleeping hours</Label>
                    <Input
                      type="number"
                      min={0.01}
                      step="any"
                      value={draft.sleepingHours}
                      onChange={(e) =>
                        updateDraft({ sleepingHours: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Walking speed (km/h)</Label>
                    <Input
                      type="number"
                      min={0.01}
                      step="any"
                      value={draft.walkingSpeed}
                      onChange={(e) =>
                        updateDraft({ walkingSpeed: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Cargo hold (kg)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={draft.cargoHold}
                      onChange={(e) =>
                        updateDraft({ cargoHold: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="border-t pt-4">
                  <LaborCategoryListEditor
                    label="Labor categories"
                    items={draft.laborCategories}
                    laborCategoryOptions={laborCategoryOptions}
                    quantityKey="proficiency"
                    quantityLabel="Proficiency"
                    quantityMin={0.01}
                    quantityStep="any"
                    onChange={(laborCategories) =>
                      updateDraft({ laborCategories: laborCategories as Worker["laborCategories"] })
                    }
                  />
                </div>

                <div className="space-y-2 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label>Daily upkeep</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateDraft({
                          dailyUpkeep: [
                            ...draft.dailyUpkeep,
                            { itemId: "", amount: 1 },
                          ],
                        })
                      }
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add
                    </Button>
                  </div>
                  {draft.dailyUpkeep.length === 0 ? (
                    <p className="text-sm text-muted-foreground">None.</p>
                  ) : (
                    draft.dailyUpkeep.map((entry, idx) => (
                      <div key={idx} className="flex gap-2 items-end">
                        <div className="flex-1 space-y-1">
                          <Label className="text-xs">Item</Label>
                          <SearchableSelect
                            options={itemOptions}
                            value={entry.itemId}
                            onChange={(v) => {
                              const next = [...draft.dailyUpkeep];
                              next[idx] = { ...next[idx], itemId: v };
                              updateDraft({ dailyUpkeep: next });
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
                            value={entry.amount}
                            onChange={(e) => {
                              const next = [...draft.dailyUpkeep];
                              next[idx] = {
                                ...next[idx],
                                amount: Number(e.target.value),
                              };
                              updateDraft({ dailyUpkeep: next });
                            }}
                          />
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            updateDraft({
                              dailyUpkeep: draft.dailyUpkeep.filter(
                                (_, i) => i !== idx,
                              ),
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                  )}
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
                    Delete worker
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Select a worker or create a new one.
              </CardContent>
            </Card>
          )
        }
      />

      <ImportExportBar
        dataType="workers"
        exportLabel="Download workers.json"
        importLabel="Load workers.json"
        onExport={() => downloadDataTypeExport("workers", getAppStateSnapshot())}
        onImportSuccess={() => {
          setSelectedId(null);
          setStatus(null);
        }}
        onImportError={(message) => setStatus(message)}
      />
    </div>
  );
}
