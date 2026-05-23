import {
  appStateSchema,
  createInitialState,
  type AppState,
} from "@/domain/schemas";
import { migrateState } from "@/storage/migrateState";
import { STORAGE_KEY, type StorageAdapter } from "@/storage/adapter";

export class LocalStorageAdapter implements StorageAdapter {
  load(): AppState | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const json: unknown = JSON.parse(raw);
      const strict = appStateSchema.safeParse(json);
      if (strict.success) return strict.data;
      const migrated = migrateState(json);
      if (migrated) {
        this.save(migrated);
        return migrated;
      }
      return null;
    } catch {
      return null;
    }
  }

  save(state: AppState): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}

export const localStorageAdapter = new LocalStorageAdapter();

export function hydrateState(): AppState {
  return localStorageAdapter.load() ?? createInitialState();
}
