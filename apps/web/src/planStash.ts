import { beforeExampleKey } from "./exampleProfile";
import { normalisePreferences } from "./preferences";
import type { Preferences } from "./types";

// The visitor's own plan, kept aside while the example profile is open.
export const loadStash = (): Preferences | null => {
  try {
    const raw = localStorage.getItem(beforeExampleKey);
    return raw ? normalisePreferences(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
};
export const saveStash = (plan: Preferences | null) => {
  try {
    if (plan) localStorage.setItem(beforeExampleKey, JSON.stringify(plan));
    else localStorage.removeItem(beforeExampleKey);
  } catch {
    /* Continue without a stash when storage is blocked. */
  }
};
