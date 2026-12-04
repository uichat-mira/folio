import { html, parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

const contentUrlAttributes: ReadonlyMap<string, string> = new Map([
  ["a", "href"],
  ["img", "src"],
  ["iframe", "src"],
]);

/** Rebase the supported URLs in rendered Markdown, including authored HTML.
 * Preserve original markup and quoting using parser-provided attribute ranges.
 * This is URL resolution, not an HTML sanitizer. */
export function rebaseFolioContentHtml(source: string, base: string): string {
  // An unencoded whitespace or attribute delimiter is not a deployment path.
  if (!base || /[\u0000-\u0020<>&"'=\x60]/.test(base) || !/<(?:a|img|iframe)[\s/>]/i.test(source)) return source;
  const tree = parseFragment(source, { sourceCodeLocationInfo: true });
  const insertions = new Set<number>();
  const visit = (node: DefaultTreeAdapterTypes.ChildNode) => {
    if (!("tagName" in node)) return;
    if (node.namespaceURI === html.NS.HTML) {
      const name = contentUrlAttributes.get(node.tagName);
      const attr = name && node.attrs.find((item) => item.name === name);
      const location = name && node.sourceCodeLocation?.attrs?.[name];
      const value = attr && attr.value;
      const path = (value || "").split(/[?#]/, 1)[0];
      if (value && location && value.startsWith("/") && !value.startsWith("//") &&
          !value.startsWith("/\\") && path !== base && !path.startsWith(base + "/")) {
        const raw = source.slice(location.startOffset, location.endOffset);
        const prefix = raw.match(/^[^=\s]+[\t\n\f\r ]*=[\t\n\f\r ]*["']?(?=\/)/);
        if (prefix) insertions.add(location.startOffset + prefix[0].length);
      }
    }
    node.childNodes.forEach(visit);
  };
  tree.childNodes.forEach(visit);
  const parts: string[] = [];
  let start = 0;
  for (const offset of [...insertions].sort((a, b) => a - b)) {
    parts.push(source.slice(start, offset), base);
    start = offset;
  }
  parts.push(source.slice(start));
  return parts.join("");
}
