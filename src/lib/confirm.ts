import { useSyncExternalStore } from "react";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
}

interface ConfirmState {
  open: boolean;
  options: ConfirmOptions | null;
}

let state: ConfirmState = { open: false, options: null };
let resolvePending: ((confirmed: boolean) => void) | null = null;
const listeners = new Set<() => void>();

const setState = (next: ConfirmState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

/**
 * Ask before doing something, in the app's own dialog — use this instead of
 * `window.confirm`, which looks foreign and blocks the page (session timers
 * included).
 *
 *   if (!(await confirmAction({ title: "Delete this entry?", confirmLabel: "Delete" }))) return;
 *
 * Rendered by <ConfirmHost/> in App.tsx.
 */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  // A second question replaces the first, which counts as "no".
  resolvePending?.(false);
  return new Promise((resolve) => {
    resolvePending = resolve;
    setState({ open: true, options });
  });
}

/** Answer the open question. Safe to call twice: only the first answer counts. */
export function answerConfirm(confirmed: boolean) {
  const resolve = resolvePending;
  resolvePending = null;
  // Keep the options so the text doesn't vanish during the closing animation.
  setState({ ...state, open: false });
  resolve?.(confirmed);
}

export function useConfirmState(): ConfirmState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}
