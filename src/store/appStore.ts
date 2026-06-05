import { create } from "zustand";
import {
  createDefaultAdvancedRecipe,
  createDefaultBuilding,
  createDefaultEntity,
  createDefaultItem,
  createDefaultRecipe,
  createInitialState,
  type AdvancedRecipe,
  type AppState,
  type Building,
  type Categories,
  type CategoryType,
  type CustomFieldDef,
  type Entity,
  type EntityComponentDef,
  type Item,
  type Recipe,
} from "@/domain/schemas";
import { localStorageAdapter } from "@/storage/localStorageAdapter";

interface AppStore extends AppState {
  hydrated: boolean;
  hydrate: () => void;
  replaceState: (state: AppState) => void;

  addCategory: (type: CategoryType, name: string) => void;
  removeCategory: (type: CategoryType, name: string) => void;
  setCategories: (type: CategoryType, categories: string[]) => void;

  addCustomFieldDef: (def: CustomFieldDef) => void;
  setCustomFieldDefs: (defs: CustomFieldDef[]) => void;

  addEntityComponentDef: (def: EntityComponentDef) => void;
  removeEntityComponentDef: (key: string) => void;
  setEntityComponentDefs: (defs: EntityComponentDef[]) => void;

  addItem: (item: Item) => void;
  updateItem: (item: Item) => void;
  removeItem: (id: string) => void;
  setItems: (items: Item[], customFieldDefs?: CustomFieldDef[]) => void;

  addBuilding: (building: Building) => void;
  updateBuilding: (building: Building) => void;
  removeBuilding: (id: string) => void;
  setBuildings: (buildings: Building[]) => void;

  addRecipe: (recipe: Recipe) => void;
  updateRecipe: (recipe: Recipe) => void;
  removeRecipe: (id: string) => void;
  setRecipes: (recipes: Recipe[]) => void;

  addEntity: (entity: Entity) => void;
  updateEntity: (entity: Entity) => void;
  removeEntity: (id: string) => void;
  setEntities: (
    entities: Entity[],
    entityComponentDefs?: EntityComponentDef[],
  ) => void;

  addAdvancedRecipe: (recipe: AdvancedRecipe) => void;
  updateAdvancedRecipe: (recipe: AdvancedRecipe) => void;
  removeAdvancedRecipe: (id: string) => void;
  setAdvancedRecipes: (recipes: AdvancedRecipe[]) => void;
}

let persistTimer: ReturnType<typeof setTimeout> | undefined;

function schedulePersist(state: AppState) {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    localStorageAdapter.save(state);
  }, 300);
}

export function flushPersist(state: AppState) {
  clearTimeout(persistTimer);
  localStorageAdapter.save(state);
}

function snapshot(state: AppStore): AppState {
  return {
    version: state.version,
    categories: state.categories,
    customFieldDefs: state.customFieldDefs,
    entityComponentDefs: state.entityComponentDefs,
    items: state.items,
    buildings: state.buildings,
    recipes: state.recipes,
    entities: state.entities,
    advancedRecipes: state.advancedRecipes,
  };
}

function withPersist(
  set: (
    partial:
      | Partial<AppStore>
      | ((state: AppStore) => Partial<AppStore>),
  ) => void,
  get: () => AppStore,
  partial: Partial<AppStore>,
  immediate = false,
) {
  set(partial);
  const state = snapshot(get());
  if (immediate) {
    flushPersist(state);
  } else {
    schedulePersist(state);
  }
}

export const useAppStore = create<AppStore>((set, get) => ({
  ...createInitialState(),
  hydrated: false,

  hydrate: () => {
    const loaded = localStorageAdapter.load();
    if (loaded) {
      set({ ...loaded, hydrated: true });
    } else {
      set({ hydrated: true });
    }
  },

  replaceState: (state) => {
    set({ ...state, hydrated: true });
    flushPersist(state);
  },

  addCategory: (type, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    withPersist(set, get, {
      categories: {
        ...get().categories,
        [type]: get().categories[type].includes(trimmed)
          ? get().categories[type]
          : [...get().categories[type], trimmed],
      } as Categories,
    });
  },

  removeCategory: (type, name) => {
    withPersist(set, get, {
      categories: {
        ...get().categories,
        [type]: get().categories[type].filter((c) => c !== name),
      } as Categories,
    });
  },

  setCategories: (type, categories) => {
    withPersist(set, get, {
      categories: {
        ...get().categories,
        [type]: categories,
      } as Categories,
    }, true);
  },

  addCustomFieldDef: (def) => {
    if (get().customFieldDefs.some((d) => d.key === def.key)) return;
    withPersist(set, get, {
      customFieldDefs: [...get().customFieldDefs, def],
    });
  },

  setCustomFieldDefs: (defs) => {
    withPersist(set, get, { customFieldDefs: defs });
  },

  addEntityComponentDef: (def) => {
    if (get().entityComponentDefs.some((d) => d.key === def.key)) return;
    withPersist(set, get, {
      entityComponentDefs: [...get().entityComponentDefs, def],
    });
  },

  removeEntityComponentDef: (key) => {
    withPersist(set, get, {
      entityComponentDefs: get().entityComponentDefs.filter(
        (d) => d.key !== key,
      ),
    });
  },

  setEntityComponentDefs: (defs) => {
    withPersist(set, get, { entityComponentDefs: defs }, true);
  },

  addItem: (item) => {
    withPersist(set, get, { items: [...get().items, item] });
  },

  updateItem: (item) => {
    withPersist(set, get, {
      items: get().items.map((i) => (i.id === item.id ? item : i)),
    });
  },

  removeItem: (id) => {
    withPersist(set, get, {
      items: get().items.filter((i) => i.id !== id),
    });
  },

  setItems: (items, customFieldDefs) => {
    withPersist(set, get, {
      items,
      ...(customFieldDefs ? { customFieldDefs } : {}),
    }, true);
  },

  addBuilding: (building) => {
    withPersist(set, get, { buildings: [...get().buildings, building] });
  },

  updateBuilding: (building) => {
    withPersist(set, get, {
      buildings: get().buildings.map((b) =>
        b.id === building.id ? building : b,
      ),
    });
  },

  removeBuilding: (id) => {
    withPersist(set, get, {
      buildings: get().buildings.filter((b) => b.id !== id),
    });
  },

  setBuildings: (buildings) => {
    withPersist(set, get, { buildings }, true);
  },

  addRecipe: (recipe) => {
    withPersist(set, get, { recipes: [...get().recipes, recipe] });
  },

  updateRecipe: (recipe) => {
    withPersist(set, get, {
      recipes: get().recipes.map((r) => (r.id === recipe.id ? recipe : r)),
    });
  },

  removeRecipe: (id) => {
    withPersist(set, get, {
      recipes: get().recipes.filter((r) => r.id !== id),
    });
  },

  setRecipes: (recipes) => {
    withPersist(set, get, { recipes }, true);
  },

  addEntity: (entity) => {
    withPersist(set, get, { entities: [...get().entities, entity] });
  },

  updateEntity: (entity) => {
    withPersist(set, get, {
      entities: get().entities.map((e) => (e.id === entity.id ? entity : e)),
    });
  },

  removeEntity: (id) => {
    withPersist(set, get, {
      entities: get().entities.filter((e) => e.id !== id),
    });
  },

  setEntities: (entities, entityComponentDefs) => {
    withPersist(set, get, {
      entities,
      ...(entityComponentDefs ? { entityComponentDefs } : {}),
    }, true);
  },

  addAdvancedRecipe: (recipe) => {
    withPersist(set, get, {
      advancedRecipes: [...get().advancedRecipes, recipe],
    });
  },

  updateAdvancedRecipe: (recipe) => {
    withPersist(set, get, {
      advancedRecipes: get().advancedRecipes.map((r) =>
        r.id === recipe.id ? recipe : r,
      ),
    });
  },

  removeAdvancedRecipe: (id) => {
    withPersist(set, get, {
      advancedRecipes: get().advancedRecipes.filter((r) => r.id !== id),
    });
  },

  setAdvancedRecipes: (recipes) => {
    withPersist(set, get, { advancedRecipes: recipes }, true);
  },
}));

export {
  createDefaultItem,
  createDefaultBuilding,
  createDefaultRecipe,
  createDefaultEntity,
  createDefaultAdvancedRecipe,
};
