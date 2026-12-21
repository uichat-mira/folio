import { resolveFolioAppearance, resolveFolioCodePalette, type FolioResolvedAppearance } from "../core/appearance";
import type { FolioConfig } from "../types";

type Scheme = "light" | "dark";
export type FolioAppearanceController = {
  appearance: FolioResolvedAppearance;
  effectiveScheme: Scheme;
  effectiveCodePalette: ReturnType<typeof resolveFolioCodePalette>;
  isPreviewing: boolean;
  preview: (changes: Partial<FolioResolvedAppearance>) => void;
  resetPreview: () => void;
  /** Persist a reader choice, or pass null to restore configured defaults. */
  setScheme: (value: Scheme | null) => void;
};

export type FolioAppearanceOptions = {
  config?: Pick<FolioConfig, "appearance">;
  ui?: { theme?: boolean; defaultTheme?: FolioResolvedAppearance["scheme"] };
};

// The legacy folio-theme key also stored OS-derived values.
const choiceKey = "folio-theme-choice";

function savedChoice(): Scheme | undefined {
  if (typeof window === "undefined") return;
  try {
    const value = window.localStorage.getItem(choiceKey);
    if (value === "light" || value === "dark") return value;
  } catch {
    // Storage may be blocked in embedded documents.
  }
}

function defaults({ config, ui }: FolioAppearanceOptions) {
  const appearance = resolveFolioAppearance(config ?? {});
  return { ...appearance, scheme: ui?.defaultTheme ?? appearance.scheme, enabled: ui?.theme !== false };
}

/** One store per appearance root. Creation alone installs no listeners or DOM attributes. */
export function createFolioAppearanceStore(options: FolioAppearanceOptions = {}) {
  let base = defaults(options);
  let choice = savedChoice();
  let patch: Partial<FolioResolvedAppearance> = {};
  const media = typeof window === "undefined" ? undefined : window.matchMedia?.("(prefers-color-scheme: dark)");
  const subscribers = new Set<() => void>();
  let mounted: (() => void) | undefined;

  function snapshot(): FolioAppearanceController {
    const appearance: FolioResolvedAppearance = {
      preset: patch.preset ?? base.preset,
      scheme: patch.scheme ?? choice ?? base.scheme,
      codePalette: patch.codePalette ?? base.codePalette,
    };
    const effectiveScheme: Scheme = !base.enabled ? "light" : appearance.scheme === "system"
      ? media?.matches ? "dark" : "light"
      : appearance.scheme;
    return {
      appearance,
      effectiveScheme,
      effectiveCodePalette: resolveFolioCodePalette(appearance.codePalette, effectiveScheme, appearance.preset),
      isPreviewing: Object.keys(patch).length > 0,
      preview, resetPreview, setScheme,
    };
  }

  let current = snapshot();
  function publish() {
    current = snapshot();
    subscribers.forEach(notify => notify());
  }

  function preview(changes: Partial<FolioResolvedAppearance>) {
    if (Object.keys(changes).length === 0) return;
    resolveFolioAppearance({ appearance: changes });
    patch = { ...patch, ...changes };
    publish();
  }

  function resetPreview() {
    if (!current.isPreviewing) return;
    patch = {};
    publish();
  }

  /** A deliberate choice supersedes only the preview scheme. Null forgets the choice. */
  function setScheme(value: Scheme | null) {
    if (!base.enabled) return;
    if (value !== null && value !== "dark" && value !== "light") throw new Error("Invalid Folio theme choice");
    choice = value ?? undefined;
    delete patch.scheme;
    try {
      if (value === null) window.localStorage.removeItem(choiceKey);
      else window.localStorage.setItem(choiceKey, value);
    } catch {
      // Keep the explicit choice in this store even when persistence is denied.
    }
    publish();
  }

  function configure(next: FolioAppearanceOptions) {
    const updated = defaults(next);
    if (updated.preset === base.preset && updated.scheme === base.scheme &&
        updated.codePalette === base.codePalette && updated.enabled === base.enabled) return;
    base = updated;
    publish();
  }

  function subscribe(notify: () => void) {
    subscribers.add(notify);
    return () => { subscribers.delete(notify); };
  }

  function mount(root: HTMLElement = document.documentElement) {
    if (mounted) throw new Error("Folio appearance store already mounted");
    mounted = apply;
    const keys = ["folioPreset", "folioCodePalette", "folioTheme"] as const;
    const previous = { ...root.dataset };
    const colorScheme = root.style.colorScheme;
    function apply() {
      const { appearance, effectiveScheme } = current;
      if (root.dataset.folioPreset !== appearance.preset) root.dataset.folioPreset = appearance.preset;
      if (root.dataset.folioCodePalette !== appearance.codePalette) root.dataset.folioCodePalette = appearance.codePalette;
      if (root.dataset.folioTheme !== effectiveScheme) root.dataset.folioTheme = effectiveScheme;
      root.style.colorScheme = effectiveScheme;
    }
    function onChange() {
      if (base.enabled && current.appearance.scheme === "system") publish();
    }
    const unsubscribe = subscribe(apply);
    media?.addEventListener("change", onChange);
    if (snapshot().effectiveScheme !== current.effectiveScheme) publish();
    else apply();
    return () => {
      if (mounted !== apply) return;
      unsubscribe();
      media?.removeEventListener("change", onChange);
      for (const key of keys) {
        if (previous[key] === undefined) delete root.dataset[key];
        else root.dataset[key] = previous[key];
      }
      root.style.colorScheme = colorScheme;
      mounted = undefined;
    };
  }

  return { getSnapshot: () => current, subscribe, configure, mount, preview, resetPreview, setScheme };
}
