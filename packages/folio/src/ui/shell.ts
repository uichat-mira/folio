import { shareFolioPage, shareLabels, type FolioShareData } from "./share/share-page";
import type { createFolioAppearanceStore } from "./appearance-store";

export { createFolioAppearanceStore } from "./appearance-store";
export { shareFolioPage, type FolioShareData } from "./share/share-page";

export type FolioHeaderEnhancement = {
  onSearch?: () => void;
  /** Delegate to an existing host control instead of supplying a mounted store. */
  onToggleTheme?: () => void;
  appearance?: ReturnType<typeof createFolioAppearanceStore>;
  share?: FolioShareData;
};

const mounted = new WeakMap<HTMLElement, () => void>();

/** Reinitializing a header replaces its previous enhancement. Native links remain usable after teardown. */
export function enhanceFolioHeader(header: HTMLElement, { onSearch, onToggleTheme, appearance, share }: FolioHeaderEnhancement = {}) {
  mounted.get(header)?.();
  const listeners = new AbortController();
  const { signal } = listeners;
  const menus = Array.from(header.querySelectorAll<HTMLDetailsElement>("details[data-folio-menu]"));
  const buttons: HTMLButtonElement[] = [];
  const themes: HTMLButtonElement[] = [];
  const timers = new Set<number>();

  function closeOutside(target: Node | null) {
    for (const menu of menus) {
      if (menu.open && !menu.contains(target)) menu.open = false;
    }
  }
  const doc = header.ownerDocument;
  doc.addEventListener("pointerdown", event => closeOutside(event.target as Node), { signal });
  doc.addEventListener("focusin", event => closeOutside(event.target as Node), { signal });
  header.addEventListener("click", event => {
    const target = event.target as Element;
    if (target.closest("a")) closeOutside(null);
    else if (target.closest("summary")) closeOutside(target);
  }, { signal });
  doc.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const menu = [...menus].reverse().find(item => item.open);
    if (!menu) return;
    event.preventDefault();
    menu.open = false;
    menu.querySelector("summary")?.focus();
  }, { signal });

  for (const rail of header.querySelectorAll<HTMLElement>("[data-folio-tools]")) {
    function button(action: string, text: string, click: () => void) {
      const el = doc.createElement("button");
      el.type = "button";
      el.className = "folio-static-action";
      el.dataset.folioAction = action;
      el.textContent = text;
      el.addEventListener("click", click, { signal });
      buttons.push(el);
      rail.append(el);
      return el;
    }
    if (onSearch) button("search", "搜索", () => {
      closeOutside(null);
      onSearch();
    });
    if (appearance) themes.push(button("theme", "", () => {
      appearance.setScheme(appearance.getSnapshot().effectiveScheme === "dark" ? "light" : "dark");
    }));
    else if (onToggleTheme) button("theme", "切换主题", onToggleTheme);
    if (share) {
      const el = button("share", "分享", async () => {
        const result = await shareFolioPage(share);
        if (signal.aborted || result === "cancelled") return;
        el.textContent = shareLabels[result];
        const timer = window.setTimeout(() => {
          timers.delete(timer);
          el.textContent = "分享";
        }, 1800);
        timers.add(timer);
      });
      el.setAttribute("aria-live", "polite");
    }
  }

  function updateTheme() {
    const dark = appearance?.getSnapshot().effectiveScheme === "dark";
    for (const el of themes) el.textContent = dark ? "切换到浅色模式" : "切换到暗色模式";
  }
  const unsubscribe = appearance?.subscribe(updateTheme);
  updateTheme();

  function detach() {
    if (signal.aborted) return;
    listeners.abort();
    unsubscribe?.();
    timers.forEach(timer => window.clearTimeout(timer));
    buttons.forEach(button => button.remove());
    closeOutside(null);
    mounted.delete(header);
  }
  mounted.set(header, detach);
  return detach;
}
