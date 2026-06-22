import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import { RecipeLineList } from "@/features/visualization/RecipeLineList";
import {
  advancedRecipesRunnableInBuilding,
  buildItemMap,
  expandAdvancedRecipeLines,
  expandRecipeLines,
  recipesRunnableInBuilding,
} from "@/features/visualization/recipeFormat";
import { useAppStore } from "@/store/appStore";

interface BuildingVisualizationPanelProps {
  selectedBuildingId: string | null;
  onSelectBuilding: (id: string) => void;
  onItemTickClick: (itemId: string) => void;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <p className="text-sm">{value || "—"}</p>
    </div>
  );
}

export function BuildingVisualizationPanel({
  selectedBuildingId,
  onSelectBuilding,
  onItemTickClick,
}: BuildingVisualizationPanelProps) {
  const items = useAppStore((s) => s.items);
  const buildings = useAppStore((s) => s.buildings);
  const recipes = useAppStore((s) => s.recipes);
  const advancedRecipes = useAppStore((s) => s.advancedRecipes);

  const building = buildings.find((b) => b.id === selectedBuildingId) ?? null;
  const itemMap = buildItemMap(items);

  const runnable = building
    ? [
        ...recipesRunnableInBuilding(building, recipes).flatMap((r) =>
          expandRecipeLines(r, [building], itemMap),
        ),
        ...advancedRecipesRunnableInBuilding(building, advancedRecipes).flatMap(
          (r) => expandAdvancedRecipeLines(r, [building], itemMap),
        ),
      ]
    : [];

  const costSummary = building
    ? building.buildingCost
        .map((c) => {
          const item = items.find((i) => i.id === c.itemId);
          const ticker = item?.ticker ?? "???";
          return `${c.amount}x${ticker}`;
        })
        .join(", ")
    : "";

  const constructionLaborSummary = building
    ? building.constructionLabor
        .map((l) => `${l.amount}x ${l.laborCategory || "?"}`)
        .join(", ")
    : "";

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">Building</CardTitle>
        <SearchableSelect
          options={buildings.map((b) => ({
            value: b.id,
            label: b.ticker ? `${b.name} (${b.ticker})` : b.name || b.id,
          }))}
          value={selectedBuildingId ?? ""}
          onChange={onSelectBuilding}
          placeholder="Search building..."
          emptyText="No buildings defined yet."
        />
      </CardHeader>
      <CardContent className="space-y-4">
        {!building ? (
          <p className="text-sm text-muted-foreground">
            Select a building to view details and runnable recipes.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoRow label="Name" value={building.name} />
              <InfoRow label="Ticker" value={building.ticker} />
              <InfoRow label="Category" value={building.category} />
              <InfoRow label="Crafting speed" value={String(building.craftingSpeed)} />
              <InfoRow label="Storage weight" value={String(building.storageWeight)} />
              <InfoRow label="Storage volume" value={String(building.storageVolume)} />
              <div className="sm:col-span-2">
                <InfoRow label="Description" value={building.description} />
              </div>
              <div className="sm:col-span-2">
                <InfoRow label="Construction cost (items)" value={costSummary} />
              </div>
              <div className="sm:col-span-2">
                <InfoRow
                  label="Construction cost (labor)"
                  value={constructionLaborSummary}
                />
              </div>
              <div className="sm:col-span-2">
                <InfoRow
                  label="Recipe categories enabled"
                  value={building.recipesEnabled.join(", ")}
                />
              </div>
            </div>

            <div className="space-y-2 border-t pt-4">
              <h4 className="text-sm font-medium">Runnable recipes</h4>
              <RecipeLineList
                lines={runnable}
                onItemTickClick={onItemTickClick}
                onBuildingTickClick={onSelectBuilding}
                emptyMessage="No runnable recipes for this building."
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
