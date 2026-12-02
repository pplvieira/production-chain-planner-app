import type { AppState } from "@/domain/schemas";

export interface StorageAdapter {
  load(): AppState | null;
  save(state: AppState): void;
}

export const STORAGE_KEY = "pcp-app-state-v1";
