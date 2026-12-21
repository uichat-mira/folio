import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createFolioAppearanceStore, type FolioAppearanceController, type FolioAppearanceOptions } from "./appearance-store";

const FolioAppearanceContext = createContext<FolioAppearanceController | null>(null);

/** Standalone React owner. FolioApp already supplies this provider. */
export function FolioAppearanceProvider({ config, ui, root, children }: FolioAppearanceOptions & {
  root?: HTMLElement;
  children: ReactNode;
}) {
  const [store] = useState(() => createFolioAppearanceStore({ config, ui }));
  const controls = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  useEffect(() => store.configure({ config, ui }), [store, config, ui]);
  useEffect(() => store.mount(root), [store, root]);
  return <FolioAppearanceContext.Provider value={controls}>{children}</FolioAppearanceContext.Provider>;
}

export function useFolioAppearance(): FolioAppearanceController {
  const context = useContext(FolioAppearanceContext);
  if (!context) throw new Error("useFolioAppearance must be used within FolioApp or FolioAppearanceProvider");
  return context;
}
