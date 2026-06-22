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
  labor: z.array(z.string()),
  buildings: z.array(z.string()),
  recipes: z.array(z.string()),
  entities: z.array(z.string()),
});
export type Categories = z.infer<typeof categoriesSchema>;

export const laborCategoryEntrySchema = z.object({
  laborCategory: z.string(),
  amount: z.number().positive(),
});
export type LaborCategoryEntry = z.infer<typeof laborCategoryEntrySchema>;

export const workerLaborCategoryEntrySchema = z.object({
  laborCategory: z.string(),
  proficiency: z.number().positive(),
});
export type WorkerLaborCategoryEntry = z.infer<
  typeof workerLaborCategoryEntrySchema
>;

export const workerUpkeepEntrySchema = z.object({
  itemId: z.string(),
  amount: z.number().positive(),
});
export type WorkerUpkeepEntry = z.infer<typeof workerUpkeepEntrySchema>;

export const workerSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  idLinkedToName: z.boolean(),
  description: z.string(),
  workingHours: z.number().positive(),
  sleepingHours: z.number().positive(),
  walkingSpeed: z.number().positive(),
  cargoHold: z.number().nonnegative(),
  laborCategories: z.array(workerLaborCategoryEntrySchema),
  dailyUpkeep: z.array(workerUpkeepEntrySchema),
});
export type Worker = z.infer<typeof workerSchema>;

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
  id: z.string().min(1),
  name: z.string(),
  idLinkedToName: z.boolean(),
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
  id: z.string().min(1),
  name: z.string(),
  idLinkedToName: z.boolean(),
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

export const buildingSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  idLinkedToName: z.boolean(),
  ticker: z.string().length(3),
  description: z.string(),
  category: z.string(),
  buildingCost: z.array(buildingCostSchema),
  constructionLabor: z.array(laborCategoryEntrySchema),
  recipesEnabled: z.array(z.string()),
  craftingSpeed: z.number().positive(),
  workerLimit: z.number().int().nonnegative(),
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
  id: z.string().min(1),
  name: z.string(),
  idLinkedToName: z.boolean(),
  description: z.string(),
  category: z.string(),
  duration: z.number().nonnegative(),
  ingredients: z.array(recipeIngredientSchema).min(1),
  outputs: z.array(recipeOutputSchema).min(1),
  laborRequirements: z.array(laborCategoryEntrySchema),
});
export type Recipe = z.infer<typeof recipeSchema>;

export const advancedRecipeSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  idLinkedToName: z.boolean(),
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
  fixedLabor: z.array(laborCategoryEntrySchema),
  perTargetLabor: z.array(laborCategoryEntrySchema),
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
  workers: z.array(workerSchema),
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

export const workersExportSchema = z.object({
  workers: z.array(workerSchema),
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
  labor: "Labor",
  buildings: "Building",
  recipes: "Recipe",
  entities: "Entity",
};

export const CATEGORY_FILE_NAMES: Record<CategoryType, string> = {
  items: "item-categories.json",
  labor: "labor-categories.json",
  buildings: "building-categories.json",
  recipes: "recipe-categories.json",
  entities: "entity-categories.json",
};

export function createDefaultItem(id = "untitled"): Item {
  return {
    id,
    name: "",
    idLinkedToName: true,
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

export function createDefaultBuilding(id = "untitled"): Building {
  return {
    id,
    name: "",
    idLinkedToName: true,
    ticker: "",
    description: "",
    category: "",
    buildingCost: [{ itemId: "", amount: 1 }],
    constructionLabor: [],
    recipesEnabled: [],
    craftingSpeed: 1,
    workerLimit: 0,
    storageWeight: 0,
    storageVolume: 0,
  };
}

export function createDefaultRecipe(id = "untitled"): Recipe {
  return {
    id,
    name: "",
    idLinkedToName: true,
    description: "",
    category: "",
    duration: 0,
    ingredients: [{ itemId: "", amount: 1 }],
    outputs: [{ itemId: "", amount: 1, probability: 1 }],
    laborRequirements: [],
  };
}

export function createDefaultWorker(id = "untitled"): Worker {
  return {
    id,
    name: "",
    idLinkedToName: true,
    description: "",
    workingHours: 8,
    sleepingHours: 8,
    walkingSpeed: 5,
    cargoHold: 30,
    laborCategories: [],
    dailyUpkeep: [],
  };
}

export function createDefaultEntity(id = "untitled"): Entity {
  return {
    id,
    name: "",
    idLinkedToName: true,
    description: "",
    category: "",
    volume: 0,
    weight: 0,
    componentValues: {},
  };
}

export function createDefaultAdvancedRecipe(id = "untitled"): AdvancedRecipe {
  return {
    id,
    name: "",
    idLinkedToName: true,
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
    fixedLabor: [],
    perTargetLabor: [],
  };
}

export function createInitialState(): AppState {
  return {
    version: 1,
    categories: {
      items: [],
      labor: [],
      buildings: [],
      recipes: [],
      entities: [],
    },
    customFieldDefs: [],
    entityComponentDefs: [],
    items: [],
    buildings: [],
    recipes: [],
    workers: [],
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
