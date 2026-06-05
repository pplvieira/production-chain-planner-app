import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import { RecipeLineList } from "@/features/visualization/RecipeLineList";
import {
  advancedRecipesProducingItem,
  advancedRecipesUsingItem,
  buildItemMap,
  expandAdvancedRecipeLines,
  expandRecipeLines,
  recipesProducingItem,
  recipesUsingItem,
} from "@/features/visualization/recipeFormat";
import { useAppStore } from "@/store/appStore";

interface ItemVisualizationPanelProps {
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
  onBuildingTickClick: (buildingId: string) => void;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <p className="text-sm">{value || "—"}</p>
    </div>
  );
}

export function ItemVisualizationPanel({
  selectedItemId,
  onSelectItem,
  onBuildingTickClick,
}: ItemVisualizationPanelProps) {
  const items = useAppStore((s) => s.items);
  const buildings = useAppStore((s) => s.buildings);
  const recipes = useAppStore((s) => s.recipes);
  const advancedRecipes = useAppStore((s) => s.advancedRecipes);
  const customFieldDefs = useAppStore((s) => s.customFieldDefs);

  const item = items.find((i) => i.id === selectedItemId) ?? null;
  const itemMap = buildItemMap(items);

  const produces = item
    ? [
        ...recipesProducingItem(item.id, recipes).flatMap((r) =>
          expandRecipeLines(r, buildings, itemMap),
        ),
        ...advancedRecipesProducingItem(item.id, advancedRecipes).flatMap(
          (r) => expandAdvancedRecipeLines(r, buildings, itemMap),
        ),
      ]
    : [];

  const uses = item
    ? [
        ...recipesUsingItem(item.id, recipes).flatMap((r) =>
          expandRecipeLines(r, buildings, itemMap),
        ),
        ...advancedRecipesUsingItem(item.id, advancedRecipes).flatMap((r) =>
          expandAdvancedRecipeLines(r, buildings, itemMap),
        ),
      ]
    : [];

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">Item</CardTitle>
        <SearchableSelect
          options={items.map((i) => ({
            value: i.id,
            label: i.ticker ? `${i.name} (${i.ticker})` : i.name || i.id,
          }))}
          value={selectedItemId ?? ""}
          onChange={onSelectItem}
          placeholder="Search item..."
          emptyText="No items defined yet."
        />
      </CardHeader>
      <CardContent className="space-y-4">
        {!item ? (
          <p className="text-sm text-muted-foreground">
            Select an item to view details and related recipes.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoRow label="Name" value={item.name} />
              <InfoRow label="Ticker" value={item.ticker} />
              <InfoRow label="Category" value={item.category} />
              <InfoRow label="Volume (L)" value={String(item.volume)} />
              <InfoRow label="Weight (kg)" value={String(item.weight)} />
              <InfoRow label="Spoil days" value={String(item.spoilDays)} />
              <InfoRow label="Durable" value={item.durable ? "Yes" : "No"} />
              <InfoRow label="Liquid" value={item.liquid ? "Yes" : "No"} />
              <div className="sm:col-span-2">
                <InfoRow label="Description" value={item.description} />
              </div>
              {customFieldDefs.map((def) => (
                <InfoRow
                  key={def.key}
                  label={def.key}
                  value={String(item.customFields[def.key] ?? "")}
                />
              ))}
            </div>

            <div className="space-y-2 border-t pt-4">
              <h4 className="text-sm font-medium">Recipes that produce this item</h4>
              <RecipeLineList
                lines={produces}
                onItemTickClick={onSelectItem}
                onBuildingTickClick={onBuildingTickClick}
                emptyMessage="No producing recipes found."
              />
            </div>

            <div className="space-y-2 border-t pt-4">
              <h4 className="text-sm font-medium">Recipes that use this item</h4>
              <RecipeLineList
                lines={uses}
                onItemTickClick={onSelectItem}
                onBuildingTickClick={onBuildingTickClick}
                emptyMessage="No consuming recipes found."
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
