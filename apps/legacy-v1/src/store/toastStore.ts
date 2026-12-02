import { create } from "zustand";
import { generateId } from "@/lib/utils";

export type ToastType = "success" | "error";

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  durationMs: number;
  scrollable: boolean;
}

export type ToastOptions = {
  durationMs?: number;
  scrollable?: boolean;
};

interface ToastStore {
  toasts: Toast[];
  push: (type: ToastType, message: string, options?: ToastOptions) => void;
  dismiss: (id: string) => void;
}

const DEFAULT_AUTO_DISMISS_MS = 6000;
const VERBOSE_AUTO_DISMISS_MS = 20000;
const MAX_VERBOSE_AUTO_DISMISS_MS = 120000;

function resolveToastOptions(message: string, options?: ToastOptions) {
  const scrollable =
    options?.scrollable ??
    (message.includes("\n") || message.length > 180);
  const dismissMs =
    options?.durationMs ??
    (scrollable ? VERBOSE_AUTO_DISMISS_MS : DEFAULT_AUTO_DISMISS_MS);
  const effectiveDismissMs = Math.min(
    Math.max(dismissMs, DEFAULT_AUTO_DISMISS_MS),
    MAX_VERBOSE_AUTO_DISMISS_MS,
  );
  return { scrollable, effectiveDismissMs };
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (type, message, options) => {
    const id = generateId();
    const { scrollable, effectiveDismissMs } = resolveToastOptions(
      message,
      options,
    );
    set((state) => ({
      toasts: [
        ...state.toasts,
        { id, type, message, durationMs: effectiveDismissMs, scrollable },
      ],
    }));
    window.setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((toast) => toast.id !== id),
      }));
    }, effectiveDismissMs);
  },
  dismiss: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    }));
  },
}));

export function notifySuccess(
  message: string,
  options?: number | ToastOptions,
): void {
  const resolved =
    typeof options === "number" ? { durationMs: options } : options;
  useToastStore.getState().push("success", message, resolved);
}

export function notifyError(
  message: string,
  options?: number | ToastOptions,
): void {
  const resolved =
    typeof options === "number" ? { durationMs: options } : options;
  useToastStore.getState().push("error", message, resolved);
}
