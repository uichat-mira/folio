import { basename } from "node:path";
import postcss from "postcss";
import { STYLE_ENTRIES } from "../styles/manifest.mjs";

const scope = ".folio-scope";
const dark = '[data-folio-theme="dark"]';

function localSelector(selector, module) {
  if (module === "styles") {
    if (selector.startsWith(":root")) return selector.replace(":root", scope);
    if (selector === dark) return scope + ":where(" + dark + ")";
    // The wrapper itself receives the root typography, ink and canvas.
    if (selector === "body" || selector === ".folio-shell") return null;
    if (selector === "*") return ":where(.folio-scope, .folio-scope *)";
    if (!["::selection", "button", "input", "a"].includes(selector)) {
      throw new Error("Unclassified global selector: " + selector);
    }
  }
  if (module === "content" && selector === ".folio-home") return null;
  if (module === "document-body" && selector.startsWith(".folio-hero ")) return null;
  if (selector.startsWith(dark + " ")) return ":where(.folio-scope)" + selector;
  return ":where(.folio-scope) " + selector;
}

export function scopedStyles(sources) {
  const entries = new Map();
  for (const [name, modules] of Object.entries(STYLE_ENTRIES)) {
    const pending = new Set(modules);
    const chunks = [];
    for (const { relative, text } of sources) {
      const module = basename(relative, ".css");
      if (!modules.includes(module)) continue;
      if (!pending.delete(module)) throw new Error("Ambiguous CSS module: " + module);
      const root = postcss.parse(text, { from: relative });
      root.walkRules((rule) => {
        const selectors = rule.selectors.map((s) => localSelector(s, module)).filter(Boolean);
        if (selectors.length) rule.selectors = selectors;
        else rule.remove();
      });
      chunks.push(root.toString());
    }
    if (pending.size) throw new Error("Missing CSS modules: " + [...pending].join(", "));
    entries.set("styles/" + name + ".css", chunks.join("\n"));
  }
  return entries;
}
