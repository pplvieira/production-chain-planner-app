import {
  CATEGORY_FILE_NAMES,
  type AppState,
  type CategoryType,
} from "@/domain/schemas";
import { CURRENT_JSON_FORMAT_VERSION } from "@/features/import-export/jsonFormatVersion";
import { downloadJson } from "@/lib/utils";

export const DATA_TYPE_KEYS = [
  "item-categories",
  "labor-categories",
  "building-categories",
  "recipe-categories",
  "entity-categories",
  "entity-components",
  "items",
  "buildings",
  "recipes",
  "workers",
  "entities",
  "advanced-recipes",
] as const;

export type DataTypeKey = (typeof DATA_TYPE_KEYS)[number];

const CATEGORY_TYPE_BY_DATA_TYPE: Record<
  Exclude<
    DataTypeKey,
    | "entity-components"
    | "items"
    | "buildings"
    | "recipes"
    | "workers"
    | "entities"
    | "advanced-recipes"
  >,
  CategoryType
> = {
  "item-categories": "items",
  "labor-categories": "labor",
  "building-categories": "buildings",
  "recipe-categories": "recipes",
  "entity-categories": "entities",
};

export const DATA_TYPE_FILENAMES: Record<DataTypeKey, string> = {
  "item-categories": CATEGORY_FILE_NAMES.items,
  "labor-categories": CATEGORY_FILE_NAMES.labor,
  "building-categories": CATEGORY_FILE_NAMES.buildings,
  "recipe-categories": CATEGORY_FILE_NAMES.recipes,
  "entity-categories": CATEGORY_FILE_NAMES.entities,
  "entity-components": "entity-components.json",
  items: "items.json",
  buildings: "buildings.json",
  recipes: "recipes.json",
  workers: "workers.json",
  entities: "entities.json",
  "advanced-recipes": "advanced-recipes.json",
};

export const DATA_TYPE_LABELS: Record<DataTypeKey, string> = {
  "item-categories": "Item categories",
  "labor-categories": "Labor categories",
  "building-categories": "Building categories",
  "recipe-categories": "Recipe categories",
  "entity-categories": "Entity categories",
  "entity-components": "Entity components",
  items: "Items",
  buildings: "Buildings",
  recipes: "Recipes",
  workers: "Workers",
  entities: "Entities",
  "advanced-recipes": "Advanced recipes",
};

export function exportPayload(dataType: DataTypeKey, state: AppState): unknown {
  const meta = {
    dataType,
    formatVersion: CURRENT_JSON_FORMAT_VERSION,
  };

  switch (dataType) {
    case "item-categories":
    case "labor-categories":
    case "building-categories":
    case "recipe-categories":
    case "entity-categories":
      return {
        ...meta,
        categories: state.categories[CATEGORY_TYPE_BY_DATA_TYPE[dataType]],
      };
    case "entity-components":
      return {
        ...meta,
        entityComponentDefs: state.entityComponentDefs,
      };
    case "items":
      return {
        ...meta,
        customFieldDefs: state.customFieldDefs,
        items: state.items,
      };
    case "buildings":
      return { ...meta, buildings: state.buildings };
    case "recipes":
      return { ...meta, recipes: state.recipes };
    case "workers":
      return { ...meta, workers: state.workers };
    case "entities":
      return {
        ...meta,
        entityComponentDefs: state.entityComponentDefs,
        entities: state.entities,
      };
    case "advanced-recipes":
      return { ...meta, advancedRecipes: state.advancedRecipes };
  }
}

export const CATEGORY_TYPE_TO_DATA_TYPE: Record<CategoryType, DataTypeKey> = {
  items: "item-categories",
  labor: "labor-categories",
  buildings: "building-categories",
  recipes: "recipe-categories",
  entities: "entity-categories",
};

export function downloadDataTypeExport(
  dataType: DataTypeKey,
  state: AppState,
): void {
  downloadJson(DATA_TYPE_FILENAMES[dataType], exportPayload(dataType, state));
}

export function exportAllPayloads(
  state: AppState,
): { dataType: DataTypeKey; filename: string; payload: unknown }[] {
  return DATA_TYPE_KEYS.map((dataType) => ({
    dataType,
    filename: DATA_TYPE_FILENAMES[dataType],
    payload: exportPayload(dataType, state),
  }));
}
