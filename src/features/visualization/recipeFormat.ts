import type { AdvancedRecipe, Building, Item, Recipe } from "@/domain/schemas";

export interface TickRef {
  type: "item" | "building";
  id: string;
  ticker: string;
}

export interface RecipeAmountPart {
  amount: number;
  itemId: string;
  ticker: string;
  perTarget: boolean;
}

export interface RecipeLineParts {
  inputs: RecipeAmountPart[];
  building: { id: string; ticker: string } | null;
  outputs: RecipeAmountPart[];
  fixedDuration: number;
  perTargetDuration: number;
}

/** U+00D7 multiplication sign — widely supported in modern browsers and monospace fonts */
export const RECIPE_MULTIPLY = "\u00D7";
export const RECIPE_JOIN = "\u0020 + \u0020";

export const PER_TARGET_SUFFIX = "/t";

export function formatAmountTicker(
  amount: number,
  ticker: string,
  perTarget = false,
): string {
  return `${amount}${RECIPE_MULTIPLY}${ticker}${perTarget ? PER_TARGET_SUFFIX : ""}`;
}

export function formatDuration(
  fixedDuration: number,
  perTargetDuration: number,
): string {
  const parts: string[] = [];
  if (fixedDuration > 0) parts.push(`${fixedDuration}s`);
  if (perTargetDuration > 0) parts.push(`${perTargetDuration}s${PER_TARGET_SUFFIX}`);
  if (parts.length === 0) return "(0s)";
  return `(${parts.join(" + ")})`;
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
  recipe: { category: string },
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
      perTarget: false,
    })),
    building: building
      ? { id: building.id, ticker: building.ticker || "---" }
      : null,
    outputs: recipe.outputs.map((out) => ({
      amount: out.amount,
      itemId: out.itemId,
      ticker: getItemTicker(itemMap, out.itemId),
      perTarget: false,
    })),
    fixedDuration: recipe.duration,
    perTargetDuration: 0,
  };
}

export function buildAdvancedRecipeLineParts(
  recipe: AdvancedRecipe,
  building: Building | null,
  itemMap: Map<string, Item>,
): RecipeLineParts {
  const toPart = (
    entry: { itemId: string; amount: number },
    perTarget: boolean,
  ): RecipeAmountPart => ({
    amount: entry.amount,
    itemId: entry.itemId,
    ticker: getItemTicker(itemMap, entry.itemId),
    perTarget,
  });

  return {
    inputs: [
      ...recipe.fixedCosts.map((c) => toPart(c, false)),
      ...recipe.perTargetCosts.map((c) => toPart(c, true)),
    ],
    building: building
      ? { id: building.id, ticker: building.ticker || "---" }
      : null,
    outputs: [
      ...recipe.fixedYields.map((y) => toPart(y, false)),
      ...recipe.perTargetYields.map((y) => toPart(y, true)),
    ],
    fixedDuration: recipe.fixedDuration,
    perTargetDuration: recipe.perTargetDuration,
  };
}

export function formatAmountParts(parts: RecipeAmountPart[]): string {
  return parts
    .map((p) => formatAmountTicker(p.amount, p.ticker, p.perTarget))
    .join(RECIPE_JOIN);
}

export function formatInputs(inputs: RecipeLineParts["inputs"]): string {
  return formatAmountParts(inputs);
}

export function formatOutputs(outputs: RecipeLineParts["outputs"]): string {
  return formatAmountParts(outputs);
}

export function formatLeftPart(parts: RecipeLineParts): string {
  return formatInputs(parts.inputs);
}

export function formatAtPart(parts: RecipeLineParts): string {
  return `@ ${parts.building?.ticker ?? "---"}`;
}

export function formatRightPart(parts: RecipeLineParts): string {
  return `-> ${formatOutputs(parts.outputs)} ${formatDuration(parts.fixedDuration, parts.perTargetDuration)}`;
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

export function expandAdvancedRecipeLines(
  recipe: AdvancedRecipe,
  buildings: Building[],
  itemMap: Map<string, Item>,
): RecipeLineParts[] {
  const eligible = getBuildingsForRecipe(recipe, buildings);
  if (eligible.length === 0) {
    return [buildAdvancedRecipeLineParts(recipe, null, itemMap)];
  }
  return eligible.map((b) => buildAdvancedRecipeLineParts(recipe, b, itemMap));
}

export function advancedRecipesProducingItem(
  itemId: string,
  recipes: AdvancedRecipe[],
): AdvancedRecipe[] {
  return recipes.filter(
    (r) =>
      r.fixedYields.some((y) => y.itemId === itemId) ||
      r.perTargetYields.some((y) => y.itemId === itemId),
  );
}

export function advancedRecipesUsingItem(
  itemId: string,
  recipes: AdvancedRecipe[],
): AdvancedRecipe[] {
  return recipes.filter(
    (r) =>
      r.fixedCosts.some((c) => c.itemId === itemId) ||
      r.perTargetCosts.some((c) => c.itemId === itemId),
  );
}

export function advancedRecipesRunnableInBuilding(
  building: Building,
  recipes: AdvancedRecipe[],
): AdvancedRecipe[] {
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
