import { z } from "zod";

export const FIELD_TYPES = ["string", "float", "int", "boolean"] as const;
export const fieldTypeSchema = z.enum(FIELD_TYPES);
export type FieldType = z.infer<typeof fieldTypeSchema>;

export const customFieldDefSchema = z.object({
  key: z.string().min(1),
  type: fieldTypeSchema,
});
export type CustomFieldDef = z.infer<typeof customFieldDefSchema>;

export const categoriesSchema = z.object({
  items: z.array(z.string()),
  workers: z.array(z.string()),
  buildings: z.array(z.string()),
  recipes: z.array(z.string()),
});
export type Categories = z.infer<typeof categoriesSchema>;

export const itemSchema = z.object({
  id: z.string(),
  name: z.string(),
  ticker: z.string().length(3),
  description: z.string(),
  category: z.string(),
  volume: z.number().nonnegative(),
  weight: z.number().nonnegative(),
  durable: z.boolean(),
  spoilDays: z.number().nonnegative(),
  liquid: z.boolean(),
  customFields: z.record(
    z.union([z.string(), z.number(), z.boolean(), z.null()]),
  ),
});
export type Item = z.infer<typeof itemSchema>;

export const buildingCostSchema = z.object({
  itemId: z.string(),
  amount: z.number().int().positive(),
});
export type BuildingCost = z.infer<typeof buildingCostSchema>;

export const workforceEntrySchema = z.object({
  workerCategory: z.string(),
  amount: z.number().int().positive(),
});
export type WorkforceEntry = z.infer<typeof workforceEntrySchema>;

export const buildingSchema = z.object({
  id: z.string(),
  name: z.string(),
  ticker: z.string().length(3),
  description: z.string(),
  category: z.string(),
  buildingCost: z.array(buildingCostSchema),
  recipesEnabled: z.array(z.string()),
  craftingSpeed: z.number().positive(),
  workforce: z.array(workforceEntrySchema),
  storageWeight: z.number().nonnegative(),
  storageVolume: z.number().nonnegative(),
});
export type Building = z.infer<typeof buildingSchema>;

export const recipeIngredientSchema = z.object({
  itemId: z.string(),
  amount: z.number().int().positive(),
});
export type RecipeIngredient = z.infer<typeof recipeIngredientSchema>;

export const recipeOutputSchema = z.object({
  itemId: z.string(),
  amount: z.number().int().positive(),
  probability: z.number().min(0).max(1),
});
export type RecipeOutput = z.infer<typeof recipeOutputSchema>;

export const recipeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  duration: z.number().nonnegative(),
  ingredients: z.array(recipeIngredientSchema).min(1),
  outputs: z.array(recipeOutputSchema).min(1),
});
export type Recipe = z.infer<typeof recipeSchema>;

export const appStateSchema = z.object({
  version: z.literal(1),
  categories: categoriesSchema,
  customFieldDefs: z.array(customFieldDefSchema),
  items: z.array(itemSchema),
  buildings: z.array(buildingSchema),
  recipes: z.array(recipeSchema),
});
export type AppState = z.infer<typeof appStateSchema>;

export const categoryListSchema = z.array(z.string());

export const itemsExportSchema = z.object({
  customFieldDefs: z.array(customFieldDefSchema),
  items: z.array(itemSchema),
});

export const buildingsExportSchema = z.object({
  buildings: z.array(buildingSchema),
});

export const recipesExportSchema = z.object({
  recipes: z.array(recipeSchema),
});

export type CategoryType = keyof Categories;

export const CATEGORY_LABELS: Record<CategoryType, string> = {
  items: "Item",
  workers: "Worker",
  buildings: "Building",
  recipes: "Recipe",
};

export const CATEGORY_FILE_NAMES: Record<CategoryType, string> = {
  items: "item-categories.json",
  workers: "worker-categories.json",
  buildings: "building-categories.json",
  recipes: "recipe-categories.json",
};

export function createDefaultItem(id: string): Item {
  return {
    id,
    name: "",
    ticker: "",
    description: "",
    category: "",
    volume: 0,
    weight: 0,
    durable: false,
    spoilDays: 0,
    liquid: false,
    customFields: {},
  };
}

export function createDefaultBuilding(id: string): Building {
  return {
    id,
    name: "",
    ticker: "",
    description: "",
    category: "",
    buildingCost: [{ itemId: "", amount: 1 }],
    recipesEnabled: [],
    craftingSpeed: 1,
    workforce: [{ workerCategory: "", amount: 1 }],
    storageWeight: 0,
    storageVolume: 0,
  };
}

export function createDefaultRecipe(id: string): Recipe {
  return {
    id,
    name: "",
    description: "",
    category: "",
    duration: 0,
    ingredients: [{ itemId: "", amount: 1 }],
    outputs: [{ itemId: "", amount: 1, probability: 1 }],
  };
}

export function createInitialState(): AppState {
  return {
    version: 1,
    categories: {
      items: [],
      workers: [],
      buildings: [],
      recipes: [],
    },
    customFieldDefs: [],
    items: [],
    buildings: [],
    recipes: [],
  };
}

export function normalizeTicker(value: unknown, fallback = "???"): string {
  const raw = String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (raw.length >= 3) return raw.slice(0, 3);
  if (raw.length > 0) return raw.padEnd(3, "0");
  return fallback;
}
