import type { AppState } from "@/domain/schemas";

function replaceId(value: string, oldId: string, newId: string): string {
  return value === oldId ? newId : value;
}

export function remapItemIdInState(
  state: AppState,
  oldId: string,
  newId: string,
): AppState {
  if (oldId === newId) return state;

  return {
    ...state,
    buildings: state.buildings.map((building) => ({
      ...building,
      buildingCost: building.buildingCost.map((cost) => ({
        ...cost,
        itemId: replaceId(cost.itemId, oldId, newId),
      })),
    })),
    recipes: state.recipes.map((recipe) => ({
      ...recipe,
      ingredients: recipe.ingredients.map((ing) => ({
        ...ing,
        itemId: replaceId(ing.itemId, oldId, newId),
      })),
      outputs: recipe.outputs.map((out) => ({
        ...out,
        itemId: replaceId(out.itemId, oldId, newId),
      })),
    })),
    workers: state.workers.map((worker) => ({
      ...worker,
      dailyUpkeep: worker.dailyUpkeep.map((entry) => ({
        ...entry,
        itemId: replaceId(entry.itemId, oldId, newId),
      })),
    })),
    advancedRecipes: state.advancedRecipes.map((recipe) => ({
      ...recipe,
      fixedCosts: recipe.fixedCosts.map((cost) => ({
        ...cost,
        itemId: replaceId(cost.itemId, oldId, newId),
      })),
      perTargetCosts: recipe.perTargetCosts.map((cost) => ({
        ...cost,
        itemId: replaceId(cost.itemId, oldId, newId),
      })),
      fixedYields: recipe.fixedYields.map((yieldEntry) => ({
        ...yieldEntry,
        itemId: replaceId(yieldEntry.itemId, oldId, newId),
      })),
      perTargetYields: recipe.perTargetYields.map((yieldEntry) => ({
        ...yieldEntry,
        itemId: replaceId(yieldEntry.itemId, oldId, newId),
      })),
    })),
  };
}

export function remapEntityIdInState(
  state: AppState,
  oldId: string,
  newId: string,
): AppState {
  if (oldId === newId) return state;

  return {
    ...state,
    advancedRecipes: state.advancedRecipes.map((recipe) => ({
      ...recipe,
      targetFilter: {
        ...recipe.targetFilter,
        requireEntity: replaceId(
          recipe.targetFilter.requireEntity,
          oldId,
          newId,
        ),
      },
    })),
  };
}
