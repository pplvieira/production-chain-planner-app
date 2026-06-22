import type {
  AdvancedRecipe,
  Building,
  CustomFieldDef,
  Entity,
  EntityComponentDef,
  Item,
  Recipe,
  Worker,
  WorkerLaborCategoryEntry,
} from "@/domain/schemas";

export function dedupeById<T extends { id: string }>(
  items: T[],
  laterWins = true,
): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    if (laterWins || !map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function mergeUniqueStrings(
  lists: string[][],
  laterWins = true,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const ordered = laterWins ? lists : [...lists].reverse();

  for (const list of ordered) {
    for (const value of list) {
      const trimmed = value.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      result.push(trimmed);
    }
  }

  return laterWins ? result : result.reverse();
}

export function mergeDefsByKey<T extends { key: string }>(
  lists: T[][],
  laterWins = true,
): T[] {
  const map = new Map<string, T>();
  const ordered = laterWins ? lists : [...lists].reverse();

  for (const list of ordered) {
    for (const def of list) {
      if (laterWins || !map.has(def.key)) {
        map.set(def.key, def);
      }
    }
  }

  return Array.from(map.values());
}

export function dedupeWorkerLaborCategories(
  entries: WorkerLaborCategoryEntry[],
  laterWins = true,
): WorkerLaborCategoryEntry[] {
  const map = new Map<string, WorkerLaborCategoryEntry>();
  const ordered = laterWins ? entries : [...entries].reverse();

  for (const entry of ordered) {
    if (!entry.laborCategory) continue;
    if (laterWins || !map.has(entry.laborCategory)) {
      map.set(entry.laborCategory, entry);
    }
  }

  return Array.from(map.values());
}

export function mergeWorkers(workers: Worker[], laterWins = true): Worker[] {
  const merged = dedupeById(workers, laterWins);
  return merged.map((worker) => ({
    ...worker,
    laborCategories: dedupeWorkerLaborCategories(worker.laborCategories, laterWins),
  }));
}

export function mergeItems(
  items: Item[],
  laterWins = true,
): Item[] {
  return dedupeById(items, laterWins);
}

export function mergeBuildings(
  buildings: Building[],
  laterWins = true,
): Building[] {
  return dedupeById(buildings, laterWins);
}

export function mergeRecipes(
  recipes: Recipe[],
  laterWins = true,
): Recipe[] {
  return dedupeById(recipes, laterWins);
}

export function mergeEntities(
  entities: Entity[],
  laterWins = true,
): Entity[] {
  return dedupeById(entities, laterWins);
}

export function mergeAdvancedRecipes(
  recipes: AdvancedRecipe[],
  laterWins = true,
): AdvancedRecipe[] {
  return dedupeById(recipes, laterWins);
}

export function mergeCustomFieldDefs(
  lists: CustomFieldDef[][],
  laterWins = true,
): CustomFieldDef[] {
  return mergeDefsByKey(lists, laterWins);
}

export function mergeEntityComponentDefs(
  lists: EntityComponentDef[][],
  laterWins = true,
): EntityComponentDef[] {
  return mergeDefsByKey(lists, laterWins);
}
