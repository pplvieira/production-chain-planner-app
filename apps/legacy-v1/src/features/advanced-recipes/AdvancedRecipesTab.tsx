import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
  advancedRecipeSchema,
  BOOLEAN_CONDITION_OPERATORS,
  getComponentDef,
  isBooleanComponent,
  MUTATION_ACTIONS,
  NUMERICAL_CONDITION_OPERATORS,
  type AdvancedRecipe,
  type PerTargetMutation,
  type RecipeIngredient,
  type RecipeOutput,
  type TargetCondition,
} from "@/domain/schemas";
import { downloadDataTypeExport } from "@/features/import-export/dataTypes";
import { ensureUniqueId, validateEntityId } from "@/lib/entityId";
import {
  createDefaultAdvancedRecipe,
  getAppStateSnapshot,
  useAppStore,
} from "@/store/appStore";

function CostListEditor({
  label,
  items,
  itemOptions,
  onChange,
}: {
  label: string;
  items: RecipeIngredient[];
  itemOptions: { value: string; label: string }[];
  onChange: (items: RecipeIngredient[]) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            onChange([...items, { itemId: "", amount: 1 }])
          }
        >
          <Plus className="h-4 w-4 mr-1" /> Add
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">None.</p>
      ) : (
        items.map((entry, idx) => (
          <div key={idx} className="flex gap-2 items-end">
            <div className="flex-1 space-y-1">
              <Label className="text-xs">Item</Label>
              <SearchableSelect
                options={itemOptions}
                value={entry.itemId}
                onChange={(v) => {
                  const next = [...items];
                  next[idx] = { ...next[idx], itemId: v };
                  onChange(next);
                }}
                placeholder="Select item"
              />
            </div>
            <div className="w-24 space-y-1">
              <Label className="text-xs">Amount</Label>
              <Input
                type="number"
                min={1}
                value={entry.amount}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {
                    ...next[idx],
                    amount: Number(e.target.value),
                  };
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

function YieldListEditor({
  label,
  items,
  itemOptions,
  onChange,
}: {
  label: string;
  items: RecipeOutput[];
  itemOptions: { value: string; label: string }[];
  onChange: (items: RecipeOutput[]) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            onChange([...items, { itemId: "", amount: 1, probability: 1 }])
          }
        >
          <Plus className="h-4 w-4 mr-1" /> Add
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">None.</p>
      ) : (
        items.map((entry, idx) => (
          <div key={idx} className="flex gap-2 items-end flex-wrap">
            <div className="flex-1 min-w-[140px] space-y-1">
              <Label className="text-xs">Item</Label>
              <SearchableSelect
                options={itemOptions}
                value={entry.itemId}
                onChange={(v) => {
                  const next = [...items];
                  next[idx] = { ...next[idx], itemId: v };
                  onChange(next);
                }}
                placeholder="Select item"
              />
            </div>
            <div className="w-24 space-y-1">
              <Label className="text-xs">Amount</Label>
              <Input
                type="number"
                min={1}
                value={entry.amount}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {
                    ...next[idx],
                    amount: Number(e.target.value),
                  };
                  onChange(next);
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
                value={entry.probability}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {
                    ...next[idx],
                    probability: Number(e.target.value),
                  };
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

export function AdvancedRecipesTab() {
  const advancedRecipes = useAppStore((s) => s.advancedRecipes);
  const items = useAppStore((s) => s.items);
  const entities = useAppStore((s) => s.entities);
  const recipeCategories = useAppStore((s) => s.categories.recipes);
  const laborCategories = useAppStore((s) => s.categories.labor);
  const entityComponentDefs = useAppStore((s) => s.entityComponentDefs);
  const addAdvancedRecipe = useAppStore((s) => s.addAdvancedRecipe);
  const updateAdvancedRecipe = useAppStore((s) => s.updateAdvancedRecipe);
  const removeAdvancedRecipe = useAppStore((s) => s.removeAdvancedRecipe);

  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdvancedRecipe | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId) {
      const r = advancedRecipes.find((x) => x.id === selectedId);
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
  }, [selectedId, advancedRecipes]);

  const itemOptions = items.map((i) => ({
    value: i.id,
    label: i.ticker ? `${i.name} (${i.ticker})` : i.name || i.id,
  }));

  const entityOptions = entities.map((e) => ({
    value: e.id,
    label: e.name || e.id,
  }));

  const componentOptions = entityComponentDefs.map((d) => ({
    value: d.key,
    label: `${d.key} (${d.type})`,
  }));

  const laborCategoryOptions = laborCategories.map((c) => ({
    value: c,
    label: c,
  }));

  const handleAdd = () => {
    const id = ensureUniqueId(
      "untitled",
      advancedRecipes.map((recipe) => recipe.id),
    );
    const recipe = createDefaultAdvancedRecipe(id);
    addAdvancedRecipe(recipe);
    setSelectedId(recipe.id);
    setStatus("New advanced recipe created.");
  };

  const handleSave = () => {
    if (!draft || !loadedId) return;
    const idError = validateEntityId(draft.id, advancedRecipes, loadedId);
    if (idError) {
      setErrors([idError]);
      return;
    }
    const parsed = advancedRecipeSchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(parsed.error.errors.map((e) => e.message));
      return;
    }
    updateAdvancedRecipe(loadedId, parsed.data);
    if (loadedId !== parsed.data.id) {
      setSelectedId(parsed.data.id);
    }
    setLoadedId(parsed.data.id);
    setErrors([]);
    setStatus("Advanced recipe saved.");
  };

  const handleDelete = () => {
    if (!draft) return;
    removeAdvancedRecipe(draft.id);
    setSelectedId(null);
    setStatus("Advanced recipe deleted.");
  };

  const updateDraft = (patch: Partial<AdvancedRecipe>) => {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
  };

  const updateTargetFilter = (
    patch: Partial<AdvancedRecipe["targetFilter"]>,
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      targetFilter: { ...draft.targetFilter, ...patch },
    });
  };

  const updateCondition = (idx: number, patch: Partial<TargetCondition>) => {
    if (!draft) return;
    const next = [...draft.targetFilter.conditions];
    next[idx] = { ...next[idx], ...patch };
    updateTargetFilter({ conditions: next });
  };

  const addCondition = () => {
    if (!draft) return;
    const firstKey = entityComponentDefs[0]?.key ?? "";
    const def = getComponentDef(entityComponentDefs, firstKey);
    updateTargetFilter({
      conditions: [
        ...draft.targetFilter.conditions,
        {
          component: firstKey,
          operator: def && isBooleanComponent(def) ? "==" : "==",
          value: def
            ? def.defaultValue
            : 0,
        },
      ],
    });
  };

  const updateMutation = (idx: number, patch: Partial<PerTargetMutation>) => {
    if (!draft) return;
    const next = [...draft.perTargetMutations];
    next[idx] = { ...next[idx], ...patch };
    updateDraft({ perTargetMutations: next });
  };

  const addMutation = () => {
    if (!draft) return;
    const firstKey = entityComponentDefs[0]?.key ?? "";
    const def = getComponentDef(entityComponentDefs, firstKey);
    updateDraft({
      perTargetMutations: [
        ...draft.perTargetMutations,
        {
          component: firstKey,
          action: "set",
          value: def ? def.defaultValue : 0,
        },
      ],
    });
  };

  return (
    <div className="space-y-4">
      {status && <p className="text-sm text-muted-foreground">{status}</p>}
      <MasterDetailLayout
        list={
          <EntityList
            title="Advanced recipes"
            items={advancedRecipes.map((r) => ({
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
                <CardTitle>Edit advanced recipe</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <EntityIdFields
                    draft={draft}
                    loadedId={loadedId ?? draft.id}
                    siblingIds={advancedRecipes.map((recipe) => recipe.id)}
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
                </div>

                <div className="space-y-3 border-t pt-4">
                  <h4 className="text-sm font-medium">Target filter</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Required entity</Label>
                      <SearchableSelect
                        options={entityOptions}
                        value={draft.targetFilter.requireEntity}
                        onChange={(v) =>
                          updateTargetFilter({ requireEntity: v })
                        }
                        placeholder="Select entity type"
                        emptyText="No entities defined yet."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Max targets</Label>
                      <Input
                        type="number"
                        min={1}
                        value={draft.targetFilter.maxTargets}
                        onChange={(e) =>
                          updateTargetFilter({
                            maxTargets: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Conditions</Label>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={addCondition}
                        disabled={entityComponentDefs.length === 0}
                      >
                        <Plus className="h-4 w-4 mr-1" /> Add
                      </Button>
                    </div>
                    {draft.targetFilter.conditions.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No conditions (targets any matching entity).
                      </p>
                    ) : (
                      draft.targetFilter.conditions.map((cond, idx) => {
                        const def = getComponentDef(
                          entityComponentDefs,
                          cond.component,
                        );
                        const operators =
                          def && isBooleanComponent(def)
                            ? BOOLEAN_CONDITION_OPERATORS
                            : NUMERICAL_CONDITION_OPERATORS;
                        return (
                          <div
                            key={idx}
                            className="flex gap-2 items-end flex-wrap"
                          >
                            <div className="flex-1 min-w-[120px] space-y-1">
                              <Label className="text-xs">Component</Label>
                              <SearchableSelect
                                options={componentOptions}
                                value={cond.component}
                                onChange={(v) => {
                                  const newDef = getComponentDef(
                                    entityComponentDefs,
                                    v,
                                  );
                                  updateCondition(idx, {
                                    component: v,
                                    operator: "==",
                                    value: newDef
                                      ? newDef.defaultValue
                                      : 0,
                                  });
                                }}
                                placeholder="Component"
                              />
                            </div>
                            <div className="w-20 space-y-1">
                              <Label className="text-xs">Operator</Label>
                              <SearchableSelect
                                options={operators.map((o) => ({
                                  value: o,
                                  label: o,
                                }))}
                                value={cond.operator}
                                onChange={(v) =>
                                  updateCondition(idx, { operator: v })
                                }
                                placeholder="Op"
                              />
                            </div>
                            <div className="w-28 space-y-1">
                              <Label className="text-xs">Value</Label>
                              {def && isBooleanComponent(def) ? (
                                <div className="flex items-center gap-2 h-9">
                                  <Checkbox
                                    checked={cond.value === true}
                                    onCheckedChange={(v) =>
                                      updateCondition(idx, {
                                        value: v === true,
                                      })
                                    }
                                  />
                                </div>
                              ) : (
                                <Input
                                  type="number"
                                  step="any"
                                  value={
                                    typeof cond.value === "number"
                                      ? cond.value
                                      : ""
                                  }
                                  onChange={(e) =>
                                    updateCondition(idx, {
                                      value: Number(e.target.value),
                                    })
                                  }
                                />
                              )}
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() =>
                                updateTargetFilter({
                                  conditions:
                                    draft.targetFilter.conditions.filter(
                                      (_, i) => i !== idx,
                                    ),
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 border-t pt-4">
                  <div className="space-y-2">
                    <Label>Fixed duration (seconds)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={draft.fixedDuration}
                      onChange={(e) =>
                        updateDraft({ fixedDuration: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Per-target duration (seconds)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={draft.perTargetDuration}
                      onChange={(e) =>
                        updateDraft({
                          perTargetDuration: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>

                <CostListEditor
                  label="Fixed costs"
                  items={draft.fixedCosts}
                  itemOptions={itemOptions}
                  onChange={(fixedCosts) => updateDraft({ fixedCosts })}
                />

                <CostListEditor
                  label="Per-target costs"
                  items={draft.perTargetCosts}
                  itemOptions={itemOptions}
                  onChange={(perTargetCosts) =>
                    updateDraft({ perTargetCosts })
                  }
                />

                <YieldListEditor
                  label="Fixed yields"
                  items={draft.fixedYields}
                  itemOptions={itemOptions}
                  onChange={(fixedYields) => updateDraft({ fixedYields })}
                />

                <YieldListEditor
                  label="Per-target yields"
                  items={draft.perTargetYields}
                  itemOptions={itemOptions}
                  onChange={(perTargetYields) =>
                    updateDraft({ perTargetYields })
                  }
                />

                <div className="space-y-2 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label>Per-target mutations</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={addMutation}
                      disabled={entityComponentDefs.length === 0}
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add
                    </Button>
                  </div>
                  {draft.perTargetMutations.length === 0 ? (
                    <p className="text-sm text-muted-foreground">None.</p>
                  ) : (
                    draft.perTargetMutations.map((mut, idx) => {
                      const def = getComponentDef(
                        entityComponentDefs,
                        mut.component,
                      );
                      const actions =
                        def && isBooleanComponent(def)
                          ? (["set"] as const)
                          : MUTATION_ACTIONS;
                      return (
                        <div
                          key={idx}
                          className="flex gap-2 items-end flex-wrap"
                        >
                          <div className="flex-1 min-w-[120px] space-y-1">
                            <Label className="text-xs">Component</Label>
                            <SearchableSelect
                              options={componentOptions}
                              value={mut.component}
                              onChange={(v) => {
                                const newDef = getComponentDef(
                                  entityComponentDefs,
                                  v,
                                );
                                updateMutation(idx, {
                                  component: v,
                                  action: "set",
                                  value: newDef
                                    ? newDef.defaultValue
                                    : 0,
                                });
                              }}
                              placeholder="Component"
                            />
                          </div>
                          <div className="w-28 space-y-1">
                            <Label className="text-xs">Action</Label>
                            <SearchableSelect
                              options={actions.map((a) => ({
                                value: a,
                                label: a,
                              }))}
                              value={mut.action}
                              onChange={(v) =>
                                updateMutation(idx, {
                                  action: v as PerTargetMutation["action"],
                                })
                              }
                              placeholder="Action"
                            />
                          </div>
                          <div className="w-28 space-y-1">
                            <Label className="text-xs">Value</Label>
                            {def && isBooleanComponent(def) ? (
                              <div className="flex items-center gap-2 h-9">
                                <Checkbox
                                  checked={mut.value === true}
                                  onCheckedChange={(v) =>
                                    updateMutation(idx, { value: v === true })
                                  }
                                />
                              </div>
                            ) : (
                              <Input
                                type="number"
                                step="any"
                                value={
                                  typeof mut.value === "number"
                                    ? mut.value
                                    : ""
                                }
                                onChange={(e) =>
                                  updateMutation(idx, {
                                    value: Number(e.target.value),
                                  })
                                }
                              />
                            )}
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              updateDraft({
                                perTargetMutations:
                                  draft.perTargetMutations.filter(
                                    (_, i) => i !== idx,
                                  ),
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="border-t pt-4">
                  <LaborCategoryListEditor
                    label="Fixed labor"
                    items={draft.fixedLabor}
                    laborCategoryOptions={laborCategoryOptions}
                    onChange={(fixedLabor) =>
                      updateDraft({
                        fixedLabor: fixedLabor as AdvancedRecipe["fixedLabor"],
                      })
                    }
                  />
                </div>

                <div className="border-t pt-4">
                  <LaborCategoryListEditor
                    label="Per-target labor"
                    items={draft.perTargetLabor}
                    laborCategoryOptions={laborCategoryOptions}
                    onChange={(perTargetLabor) =>
                      updateDraft({
                        perTargetLabor:
                          perTargetLabor as AdvancedRecipe["perTargetLabor"],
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
                Select an advanced recipe or create a new one.
              </CardContent>
            </Card>
          )
        }
      />

      <ImportExportBar
        dataType="advanced-recipes"
        exportLabel="Download advanced-recipes.json"
        importLabel="Load advanced-recipes.json"
        onExport={() =>
          downloadDataTypeExport("advanced-recipes", getAppStateSnapshot())
        }
        onImportSuccess={() => {
          setSelectedId(null);
          setStatus(null);
        }}
        onImportError={(message) => setStatus(message)}
      />
    </div>
  );
}
