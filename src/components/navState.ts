"use client";

// The nav lives in the shared (app) layout, so it stays on screen between pages.
// Pages tell it about saving through this tiny store instead of props.

import { useEffect, useSyncExternalStore } from "react";

export type NavState = {
  // Saving is silent. Only a failed save shows up: a ⌘ S key that retries.
  failed: boolean;
  // ⌘ S saves right away (and never opens the browser's "Save page" dialog).
  onSave?: () => void;
  // On the writing page, "New Entry" (⌥ W) saves the open entry and starts a blank one in place.
  onNewEntry?: () => void;
};

const EMPTY: NavState = { failed: false };
let state = EMPTY;
const listeners = new Set<() => void>();

function set(next: NavState) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNavState(): NavState {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

/** Called by a page: hands its save state to the nav while the page is shown. */
export function useNav({ failed = false, onSave, onNewEntry }: Partial<NavState>) {
  useEffect(() => {
    set({ failed, onSave, onNewEntry });
    return () => set(EMPTY);
  }, [failed, onSave, onNewEntry]);
}
