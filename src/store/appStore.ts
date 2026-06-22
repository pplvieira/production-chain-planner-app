import { create } from "zustand";
import {
  createDefaultAdvancedRecipe,
  createDefaultBuilding,
  createDefaultEntity,
  createDefaultItem,
  createDefaultRecipe,
  createDefaultWorker,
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
  type Worker,
} from "@/domain/schemas";
import { localStorageAdapter } from "@/storage/localStorageAdapter";
import { notifyError } from "@/store/toastStore";
import {
  remapEntityIdInState,
  remapItemIdInState,
} from "@/lib/remapReferences";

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
  updateItem: (previousId: string, item: Item) => void;
  removeItem: (id: string) => void;
  setItems: (items: Item[], customFieldDefs?: CustomFieldDef[]) => void;

  addBuilding: (building: Building) => void;
  updateBuilding: (previousId: string, building: Building) => void;
  removeBuilding: (id: string) => void;
  setBuildings: (buildings: Building[]) => void;

  addRecipe: (recipe: Recipe) => void;
  updateRecipe: (previousId: string, recipe: Recipe) => void;
  removeRecipe: (id: string) => void;
  setRecipes: (recipes: Recipe[]) => void;

  addWorker: (worker: Worker) => void;
  updateWorker: (previousId: string, worker: Worker) => void;
  removeWorker: (id: string) => void;
  setWorkers: (workers: Worker[]) => void;

  addEntity: (entity: Entity) => void;
  updateEntity: (previousId: string, entity: Entity) => void;
  removeEntity: (id: string) => void;
  setEntities: (
    entities: Entity[],
    entityComponentDefs?: EntityComponentDef[],
  ) => void;

  addAdvancedRecipe: (recipe: AdvancedRecipe) => void;
  updateAdvancedRecipe: (previousId: string, recipe: AdvancedRecipe) => void;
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

export function flushPersist(state: AppState): boolean {
  clearTimeout(persistTimer);
  try {
    localStorageAdapter.save(state);
    return true;
  } catch (error) {
    notifyError(
      error instanceof Error
        ? `Failed to save data: ${error.message}`
        : "Failed to save data to browser storage.",
      { scrollable: true },
    );
    return false;
  }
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
    workers: state.workers,
    entities: state.entities,
    advancedRecipes: state.advancedRecipes,
  };
}

export function getAppStateSnapshot(): AppState {
  return snapshot(useAppStore.getState());
}

function persistAppState(
  set: (
    partial:
      | Partial<AppStore>
      | ((state: AppStore) => Partial<AppStore>),
  ) => void,
  state: AppState,
  immediate = false,
) {
  set({ ...state, hydrated: true });
  if (immediate) {
    flushPersist(state);
  } else {
    schedulePersist(state);
  }
}

function replaceInList<T extends { id: string }>(
  list: T[],
  previousId: string,
  next: T,
): T[] {
  return list.map((entry) => (entry.id === previousId ? next : entry));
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
    const next = structuredClone(state);
    set({ ...next, hydrated: true });
    flushPersist(next);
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

  updateItem: (previousId, item) => {
    let state = snapshot(get());
    if (previousId !== item.id) {
      state = remapItemIdInState(state, previousId, item.id);
    }
    state.items = replaceInList(state.items, previousId, item);
    persistAppState(set, state);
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

  updateBuilding: (previousId, building) => {
    const state = snapshot(get());
    state.buildings = replaceInList(state.buildings, previousId, building);
    persistAppState(set, state);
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

  updateRecipe: (previousId, recipe) => {
    const state = snapshot(get());
    state.recipes = replaceInList(state.recipes, previousId, recipe);
    persistAppState(set, state);
  },

  removeRecipe: (id) => {
    withPersist(set, get, {
      recipes: get().recipes.filter((r) => r.id !== id),
    });
  },

  setRecipes: (recipes) => {
    withPersist(set, get, { recipes }, true);
  },

  addWorker: (worker) => {
    withPersist(set, get, { workers: [...get().workers, worker] });
  },

  updateWorker: (previousId, worker) => {
    const state = snapshot(get());
    state.workers = replaceInList(state.workers, previousId, worker);
    persistAppState(set, state);
  },

  removeWorker: (id) => {
    withPersist(set, get, {
      workers: get().workers.filter((w) => w.id !== id),
    });
  },

  setWorkers: (workers) => {
    withPersist(set, get, { workers }, true);
  },

  addEntity: (entity) => {
    withPersist(set, get, { entities: [...get().entities, entity] });
  },

  updateEntity: (previousId, entity) => {
    let state = snapshot(get());
    if (previousId !== entity.id) {
      state = remapEntityIdInState(state, previousId, entity.id);
    }
    state.entities = replaceInList(state.entities, previousId, entity);
    persistAppState(set, state);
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

  updateAdvancedRecipe: (previousId, recipe) => {
    const state = snapshot(get());
    state.advancedRecipes = replaceInList(
      state.advancedRecipes,
      previousId,
      recipe,
    );
    persistAppState(set, state);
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
  createDefaultWorker,
  createDefaultEntity,
  createDefaultAdvancedRecipe,
};
