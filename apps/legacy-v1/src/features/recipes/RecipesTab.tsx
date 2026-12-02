import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EntityList } from "@/components/shared/EntityList";
import { EntityIdFields } from "@/components/shared/EntityIdFields";
import { ImportExportBar } from "@/components/shared/ImportExportBar";
import { LaborCategoryListEditor } from "@/components/shared/LaborCategoryListEditor";
import { MasterDetailLayout } from "@/components/shared/MasterDetailLayout";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import {
  recipeSchema,
  type Recipe,
} from "@/domain/schemas";
import { downloadDataTypeExport } from "@/features/import-export/dataTypes";
import { ensureUniqueId, validateEntityId } from "@/lib/entityId";
import {
  createDefaultRecipe,
  getAppStateSnapshot,
  useAppStore,
} from "@/store/appStore";

export function RecipesTab() {
  const recipes = useAppStore((s) => s.recipes);
  const items = useAppStore((s) => s.items);
  const recipeCategories = useAppStore((s) => s.categories.recipes);
  const laborCategories = useAppStore((s) => s.categories.labor);
  const addRecipe = useAppStore((s) => s.addRecipe);
  const updateRecipe = useAppStore((s) => s.updateRecipe);
  const removeRecipe = useAppStore((s) => s.removeRecipe);

  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Recipe | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId) {
      const r = recipes.find((x) => x.id === selectedId);
      if (r) {
        setDraft(structuredClone(r));
        setLoadedId(r.id);
      } else {
        setDraft(null);
        setLoadedId(null);
      }
    } else {
      setDraft(null);
      setLoadedId(null);
    }
  }, [selectedId, recipes]);

  const itemOptions = items.map((i) => ({
    value: i.id,
    label: i.ticker ? `${i.name} (${i.ticker})` : i.name || i.id,
  }));

  const laborCategoryOptions = laborCategories.map((c) => ({
    value: c,
    label: c,
  }));

  const handleAdd = () => {
    const id = ensureUniqueId("untitled", recipes.map((recipe) => recipe.id));
    const recipe = createDefaultRecipe(id);
    addRecipe(recipe);
    setSelectedId(recipe.id);
    setStatus("New recipe created.");
  };

  const handleSave = () => {
    if (!draft || !loadedId) return;
    const idError = validateEntityId(draft.id, recipes, loadedId);
    if (idError) {
      setErrors([idError]);
      return;
    }
    const parsed = recipeSchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(parsed.error.errors.map((e) => e.message));
      return;
    }
    updateRecipe(loadedId, parsed.data);
    if (loadedId !== parsed.data.id) {
      setSelectedId(parsed.data.id);
    }
    setLoadedId(parsed.data.id);
    setErrors([]);
    setStatus("Recipe saved.");
  };

  const handleDelete = () => {
    if (!draft) return;
    removeRecipe(draft.id);
    setSelectedId(null);
    setStatus("Recipe deleted.");
  };

  const updateDraft = (patch: Partial<Recipe>) => {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
  };

  return (
    <div className="space-y-4">
      {status && <p className="text-sm text-muted-foreground">{status}</p>}
      <MasterDetailLayout
        list={
          <EntityList
            title="Recipes"
            items={recipes.map((r) => ({
              id: r.id,
              label: r.name || "Untitled",
              sublabel: r.category || undefined,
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
                <CardTitle>Edit recipe</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <EntityIdFields
                    draft={draft}
                    loadedId={loadedId ?? draft.id}
                    siblingIds={recipes.map((recipe) => recipe.id)}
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
                    <Label>Category</Label>
                    <SearchableSelect
                      options={recipeCategories.map((c) => ({
                        value: c,
                        label: c,
                      }))}
                      value={draft.category}
                      onChange={(v) => updateDraft({ category: v })}
                      placeholder="Select category"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Duration (seconds)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={draft.duration}
                      onChange={(e) =>
                        updateDraft({ duration: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label>Ingredients</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateDraft({
                          ingredients: [
                            ...draft.ingredients,
                            { itemId: "", amount: 1 },
                          ],
                        })
                      }
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add
                    </Button>
                  </div>
                  {draft.ingredients.map((ing, idx) => (
                    <div key={idx} className="flex gap-2 items-end">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Item</Label>
                        <SearchableSelect
                          options={itemOptions}
                          value={ing.itemId}
                          onChange={(v) => {
                            const next = [...draft.ingredients];
                            next[idx] = { ...next[idx], itemId: v };
                            updateDraft({ ingredients: next });
                          }}
                          placeholder="Select item"
                        />
                      </div>
                      <div className="w-24 space-y-1">
                        <Label className="text-xs">Amount</Label>
                        <Input
                          type="number"
                          min={1}
                          value={ing.amount}
                          onChange={(e) => {
                            const next = [...draft.ingredients];
                            next[idx] = {
                              ...next[idx],
                              amount: Number(e.target.value),
                            };
                            updateDraft({ ingredients: next });
                          }}
                        />
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={draft.ingredients.length <= 1}
                        onClick={() =>
                          updateDraft({
                            ingredients: draft.ingredients.filter(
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
                    <Label>Outputs</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateDraft({
                          outputs: [
                            ...draft.outputs,
                            { itemId: "", amount: 1, probability: 1 },
                          ],
                        })
                      }
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add
                    </Button>
                  </div>
                  {draft.outputs.map((out, idx) => (
                    <div key={idx} className="flex gap-2 items-end flex-wrap">
                      <div className="flex-1 min-w-[140px] space-y-1">
                        <Label className="text-xs">Item</Label>
                        <SearchableSelect
                          options={itemOptions}
                          value={out.itemId}
                          onChange={(v) => {
                            const next = [...draft.outputs];
                            next[idx] = { ...next[idx], itemId: v };
                            updateDraft({ outputs: next });
                          }}
                          placeholder="Select item"
                        />
                      </div>
                      <div className="w-24 space-y-1">
                        <Label className="text-xs">Amount</Label>
                        <Input
                          type="number"
                          min={1}
                          value={out.amount}
                          onChange={(e) => {
                            const next = [...draft.outputs];
                            next[idx] = {
                              ...next[idx],
                              amount: Number(e.target.value),
                            };
                            updateDraft({ outputs: next });
                          }}
                        />
                      </div>
                      <div className="w-28 space-y-1">
                        <Label className="text-xs">Probability</Label>
                        <Input
                          type="number"
                          min={0}
                          max={1}
                          step="0.01"
                          value={out.probability}
                          onChange={(e) => {
                            const next = [...draft.outputs];
                            next[idx] = {
                              ...next[idx],
                              probability: Number(e.target.value),
                            };
                            updateDraft({ outputs: next });
                          }}
                        />
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={draft.outputs.length <= 1}
                        onClick={() =>
                          updateDraft({
                            outputs: draft.outputs.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <LaborCategoryListEditor
                    label="Labor requirements"
                    items={draft.laborRequirements}
                    laborCategoryOptions={laborCategoryOptions}
                    onChange={(laborRequirements) =>
                      updateDraft({
                        laborRequirements:
                          laborRequirements as Recipe["laborRequirements"],
                      })
                    }
                  />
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
                    Delete recipe
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Select a recipe or create a new one.
              </CardContent>
            </Card>
          )
        }
      />

      <ImportExportBar
        dataType="recipes"
        exportLabel="Download recipes.json"
        importLabel="Load recipes.json"
        onExport={() => downloadDataTypeExport("recipes", getAppStateSnapshot())}
        onImportSuccess={() => {
          setSelectedId(null);
          setStatus(null);
        }}
        onImportError={(message) => setStatus(message)}
      />
    </div>
  );
}
