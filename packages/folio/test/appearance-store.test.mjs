import assert from "node:assert/strict";
import { test } from "node:test";
import { createFolioAppearanceStore } from "../dist/index.js";

function fixture(t, storage) {
  const listeners = new Set();
  const media = {
    matches: true,
    addEventListener(_, fn) { listeners.add(fn); },
    removeEventListener(_, fn) { listeners.delete(fn); },
  };
  const root = { dataset: { folioPreset: "editorial", other: "host" }, style: { colorScheme: "normal" } };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else delete globalThis.window;
  });
  globalThis.window = {
    matchMedia: () => media,
    get localStorage() {
      if (!storage) throw new Error("Storage blocked");
      return storage;
    },
  };
  return { root, media, listeners };
}

test("static controller survives blocked storage, restores its scope and detaches", t => {
  const { root, media, listeners } = fixture(t);
  const original = structuredClone(root);
  const store = createFolioAppearanceStore();
  assert.equal(listeners.size, 0);
  const detach = store.mount(root);
  assert.equal(listeners.size, 1);
  assert.equal(root.dataset.folioTheme, "dark");
  store.setScheme("light");
  store.preview({ preset: "graphite", scheme: "dark" });
  store.preview({ codePalette: "xuanzhi" });
  assert.equal(store.getSnapshot().effectiveCodePalette, "xuanzhi");
  assert.equal(root.dataset.folioPreset, "graphite");
  assert.throws(() => store.preview({ scheme: "wrong" }), /appearance.scheme/);
  assert.equal(root.dataset.folioTheme, "dark");
  store.resetPreview();
  assert.equal(root.dataset.folioTheme, "light");
  store.setScheme(null);
  media.matches = false;
  listeners.forEach(fn => fn());
  assert.equal(store.getSnapshot().effectiveCodePalette, "porcelain");
  detach();
  assert.equal(listeners.size, 0);
  store.preview({ scheme: "dark" });
  assert.deepEqual(root, original);
});

test("an old cleanup cannot detach a new appearance mount", t => {
  const { root, listeners } = fixture(t);
  const store = createFolioAppearanceStore();
  const old = store.mount(root);
  old();
  const detach = store.mount(root);
  store.setScheme("light");
  old();
  assert.equal(root.dataset.folioTheme, "light");
  assert.throws(() => store.mount(root), /already mounted/);
  detach();
  assert.equal(listeners.size, 0);
});

test("only explicit choices persist and disabled theme is fixed light", t => {
  const writes = [];
  const { root } = fixture(t, {
    getItem: key => key === "folio-theme-choice" ? "light" : null,
    setItem: (...args) => writes.push(args),
    removeItem: key => writes.push([key]),
  });
  const config = { appearance: { scheme: "light" } };
  const store = createFolioAppearanceStore({ config, ui: { defaultTheme: "dark" } });
  const detach = store.mount(root);
  assert.equal(root.dataset.folioTheme, "light");
  store.preview({ scheme: "system" });
  assert.equal(root.dataset.folioTheme, "dark");
  store.resetPreview();
  assert.equal(root.dataset.folioTheme, "light");
  assert.deepEqual(writes, []);
  store.setScheme(null);
  assert.equal(root.dataset.folioTheme, "dark");
  store.configure({ config });
  assert.equal(root.dataset.folioTheme, "light");
  store.setScheme("dark");
  store.configure({ config, ui: { theme: false } });
  store.preview({ scheme: "dark", preset: "editorial" });
  store.setScheme("light");
  assert.equal(root.dataset.folioTheme, "light");
  assert.equal(root.dataset.folioPreset, "editorial");
  assert.deepEqual(writes, [["folio-theme-choice"], ["folio-theme-choice", "dark"]]);
  store.resetPreview();
  store.configure({ config });
  assert.equal(root.dataset.folioTheme, "dark");
  detach();
});
