import type { Building, Item, Recipe } from "@/domain/schemas";

export interface TickRef {
  type: "item" | "building";
  id: string;
  ticker: string;
}

export interface RecipeLineParts {
  inputs: { amount: number; itemId: string; ticker: string }[];
  building: { id: string; ticker: string } | null;
  outputs: { amount: number; itemId: string; ticker: string }[];
  duration: number;
}

/** U+00D7 multiplication sign — widely supported in modern browsers and monospace fonts */
export const RECIPE_MULTIPLY = "\u00D7";
export const RECIPE_JOIN = "\u0020 + \u0020";

export function formatAmountTicker(amount: number, ticker: string): string {
  return `${amount}${RECIPE_MULTIPLY}${ticker}`;
}

export function buildItemMap(items: Item[]): Map<string, Item> {
  return new Map(items.map((i) => [i.id, i]));
}

export function buildBuildingMap(buildings: Building[]): Map<string, Building> {
  return new Map(buildings.map((b) => [b.id, b]));
}

export function getItemTicker(itemMap: Map<string, Item>, itemId: string): string {
  return itemMap.get(itemId)?.ticker ?? "???";
}

export function getBuildingsForRecipe(
  recipe: Recipe,
  buildings: Building[],
): Building[] {
  return buildings.filter((b) => b.recipesEnabled.includes(recipe.category));
}

export function buildRecipeLineParts(
  recipe: Recipe,
  building: Building | null,
  itemMap: Map<string, Item>,
): RecipeLineParts {
  return {
    inputs: recipe.ingredients.map((ing) => ({
      amount: ing.amount,
      itemId: ing.itemId,
      ticker: getItemTicker(itemMap, ing.itemId),
    })),
    building: building
      ? { id: building.id, ticker: building.ticker || "---" }
      : null,
    outputs: recipe.outputs.map((out) => ({
      amount: out.amount,
      itemId: out.itemId,
      ticker: getItemTicker(itemMap, out.itemId),
    })),
    duration: recipe.duration,
  };
}

export function formatInputs(inputs: RecipeLineParts["inputs"]): string {
  return inputs.map((i) => formatAmountTicker(i.amount, i.ticker)).join(RECIPE_JOIN);
}

export function formatOutputs(outputs: RecipeLineParts["outputs"]): string {
  return outputs.map((o) => formatAmountTicker(o.amount, o.ticker)).join(RECIPE_JOIN);
}

export function formatLeftPart(parts: RecipeLineParts): string {
  return formatInputs(parts.inputs);
}

export function formatAtPart(parts: RecipeLineParts): string {
  return `@ ${parts.building?.ticker ?? "---"}`;
}

export function formatRightPart(parts: RecipeLineParts): string {
  return `-> ${formatOutputs(parts.outputs)} (${parts.duration}s)`;
}

export function expandRecipeLines(
  recipe: Recipe,
  buildings: Building[],
  itemMap: Map<string, Item>,
): RecipeLineParts[] {
  const eligible = getBuildingsForRecipe(recipe, buildings);
  if (eligible.length === 0) {
    return [buildRecipeLineParts(recipe, null, itemMap)];
  }
  return eligible.map((b) => buildRecipeLineParts(recipe, b, itemMap));
}

export function recipesProducingItem(itemId: string, recipes: Recipe[]): Recipe[] {
  return recipes.filter((r) => r.outputs.some((o) => o.itemId === itemId));
}

export function recipesUsingItem(itemId: string, recipes: Recipe[]): Recipe[] {
  return recipes.filter((r) => r.ingredients.some((i) => i.itemId === itemId));
}

export function recipesRunnableInBuilding(
  building: Building,
  recipes: Recipe[],
): Recipe[] {
  return recipes.filter((r) => building.recipesEnabled.includes(r.category));
}

export function findItemByTicker(items: Item[], ticker: string): Item | undefined {
  const upper = ticker.toUpperCase();
  return items.find((i) => i.ticker.toUpperCase() === upper);
}

export function findBuildingByTicker(
  buildings: Building[],
  ticker: string,
): Building | undefined {
  const upper = ticker.toUpperCase();
  return buildings.find((b) => b.ticker.toUpperCase() === upper);
}
