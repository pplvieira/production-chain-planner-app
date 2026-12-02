import { useStore } from "zustand";
import { packStore, type PackState } from "./packStore";

export function usePackStore(): PackState;
export function usePackStore<T>(selector: (state: PackState) => T): T;
export function usePackStore<T>(selector?: (state: PackState) => T) {
  return useStore(packStore, selector ?? ((s) => s as T));
}
