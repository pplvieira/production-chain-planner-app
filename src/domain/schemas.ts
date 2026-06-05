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
  entities: z.array(z.string()),
});
export type Categories = z.infer<typeof categoriesSchema>;

export const ENTITY_COMPONENT_TYPES = ["numerical", "boolean"] as const;
export const entityComponentTypeSchema = z.enum(ENTITY_COMPONENT_TYPES);
export type EntityComponentType = z.infer<typeof entityComponentTypeSchema>;

export const numericalComponentDefSchema = z.object({
  key: z.string().min(1),
  type: z.literal("numerical"),
  defaultValue: z.number(),
  min: z.number(),
  max: z.number(),
});
export type NumericalComponentDef = z.infer<typeof numericalComponentDefSchema>;

export const booleanComponentDefSchema = z.object({
  key: z.string().min(1),
  type: z.literal("boolean"),
  defaultValue: z.boolean(),
});
export type BooleanComponentDef = z.infer<typeof booleanComponentDefSchema>;

export const entityComponentDefSchema = z
  .discriminatedUnion("type", [
    numericalComponentDefSchema,
    booleanComponentDefSchema,
  ])
  .refine((d) => d.type !== "numerical" || d.min <= d.max, {
    message: "Min must be <= max",
    path: ["min"],
  });
export type EntityComponentDef = z.infer<typeof entityComponentDefSchema>;

export const entitySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  volume: z.number().nonnegative(),
  weight: z.number().nonnegative(),
  componentValues: z.record(z.union([z.number(), z.boolean()])),
});
export type Entity = z.infer<typeof entitySchema>;

export const NUMERICAL_CONDITION_OPERATORS = [
  "<",
  ">",
  "<=",
  ">=",
  "==",
  "!=",
] as const;
export const BOOLEAN_CONDITION_OPERATORS = ["==", "!="] as const;
export const numericalConditionOperatorSchema = z.enum(
  NUMERICAL_CONDITION_OPERATORS,
);
export const booleanConditionOperatorSchema = z.enum(
  BOOLEAN_CONDITION_OPERATORS,
);

export const targetConditionSchema = z.object({
  component: z.string().min(1),
  operator: z.string().min(1),
  value: z.union([z.number(), z.boolean()]),
});
export type TargetCondition = z.infer<typeof targetConditionSchema>;

export const targetFilterSchema = z.object({
  requireEntity: z.string(),
  conditions: z.array(targetConditionSchema),
  maxTargets: z.number().int().positive(),
});
export type TargetFilter = z.infer<typeof targetFilterSchema>;

export const MUTATION_ACTIONS = ["add", "subtract", "set"] as const;
export const mutationActionSchema = z.enum(MUTATION_ACTIONS);
export type MutationAction = z.infer<typeof mutationActionSchema>;

export const perTargetMutationSchema = z.object({
  component: z.string().min(1),
  action: mutationActionSchema,
  value: z.union([z.number(), z.boolean()]),
});
export type PerTargetMutation = z.infer<typeof perTargetMutationSchema>;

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

export const advancedRecipeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  targetFilter: targetFilterSchema,
  fixedCosts: z.array(recipeIngredientSchema),
  fixedDuration: z.number().nonnegative(),
  perTargetCosts: z.array(recipeIngredientSchema),
  perTargetDuration: z.number().nonnegative(),
  fixedYields: z.array(recipeOutputSchema),
  perTargetYields: z.array(recipeOutputSchema),
  perTargetMutations: z.array(perTargetMutationSchema),
});
export type AdvancedRecipe = z.infer<typeof advancedRecipeSchema>;

export const appStateSchema = z.object({
  version: z.literal(1),
  categories: categoriesSchema,
  customFieldDefs: z.array(customFieldDefSchema),
  entityComponentDefs: z.array(entityComponentDefSchema),
  items: z.array(itemSchema),
  buildings: z.array(buildingSchema),
  recipes: z.array(recipeSchema),
  entities: z.array(entitySchema),
  advancedRecipes: z.array(advancedRecipeSchema),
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

export const entitiesExportSchema = z.object({
  entityComponentDefs: z.array(entityComponentDefSchema),
  entities: z.array(entitySchema),
});

export const advancedRecipesExportSchema = z.object({
  advancedRecipes: z.array(advancedRecipeSchema),
});

export type CategoryType = keyof Categories;

export const CATEGORY_LABELS: Record<CategoryType, string> = {
  items: "Item",
  workers: "Worker",
  buildings: "Building",
  recipes: "Recipe",
  entities: "Entity",
};

export const CATEGORY_FILE_NAMES: Record<CategoryType, string> = {
  items: "item-categories.json",
  workers: "worker-categories.json",
  buildings: "building-categories.json",
  recipes: "recipe-categories.json",
  entities: "entity-categories.json",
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

export function createDefaultEntity(id: string): Entity {
  return {
    id,
    name: "",
    description: "",
    category: "",
    volume: 0,
    weight: 0,
    componentValues: {},
  };
}

export function createDefaultAdvancedRecipe(id: string): AdvancedRecipe {
  return {
    id,
    name: "",
    description: "",
    category: "",
    targetFilter: {
      requireEntity: "",
      conditions: [],
      maxTargets: 1,
    },
    fixedCosts: [],
    fixedDuration: 0,
    perTargetCosts: [],
    perTargetDuration: 0,
    fixedYields: [],
    perTargetYields: [],
    perTargetMutations: [],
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
      entities: [],
    },
    customFieldDefs: [],
    entityComponentDefs: [],
    items: [],
    buildings: [],
    recipes: [],
    entities: [],
    advancedRecipes: [],
  };
}

export function getComponentDef(
  defs: EntityComponentDef[],
  key: string,
): EntityComponentDef | undefined {
  return defs.find((d) => d.key === key);
}

export function isNumericalComponent(
  def: EntityComponentDef,
): def is NumericalComponentDef {
  return def.type === "numerical";
}

export function isBooleanComponent(
  def: EntityComponentDef,
): def is BooleanComponentDef {
  return def.type === "boolean";
}

export function normalizeTicker(value: unknown, fallback = "???"): string {
  const raw = String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (raw.length >= 3) return raw.slice(0, 3);
  if (raw.length > 0) return raw.padEnd(3, "0");
  return fallback;
}
