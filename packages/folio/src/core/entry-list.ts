import { pageHref } from "./paths";
import type { FolioDoc } from "../types";

export type FolioEntryTagLink = { label: string; href: string };
export type FolioEntryMetaPart = string | FolioEntryTagLink;
export type FolioListRowOptions = {
  /** Text and independent links, in display order. No HTML interpolation. */
  meta?: string | readonly FolioEntryMetaPart[];
  titleLang?: string;
  /** Optional data-group marker for the host's own filters. */
  group?: string;
};

export type FolioListEntry = FolioListRowOptions & {
  id?: string;
  href: string;
  title: string;
  description?: string;
  date?: string;
  category?: string;
  cover?: string;
  coverAlt?: string;
  target?: "_blank" | "_self";
};

export type FolioListRow = FolioDoc | FolioListEntry;
export type FolioEntryListProps = {
  entries: readonly FolioListRow[];
  headingLevel?: "h2" | "h3";
  variant?: "editorial" | "shelf";
  showNumbers?: boolean;
  numberOffset?: number;
  emptyMessage?: string;
  tagLinks?: ReadonlyMap<string, readonly FolioEntryTagLink[]>;
  /** The index is zero-based and includes numberOffset. */
  rowOptions?: (row: FolioListRow, index: number) => FolioListRowOptions | undefined;
};

// Pagination supplies final URLs. Only entry destinations need page formatting.
export function listDestination(
  value: string,
  target?: FolioListEntry["target"],
  kind?: "route" | "link",
  trailingSlash = false,
) {
  if (value.trim() !== value || /[\x00-\x1f\\]/.test(value)) {
    throw new Error("Folio list entry: invalid href " + JSON.stringify(value));
  }
  if (/^\/(?!\/)|^[?#]/.test(value)) {
    return { href: kind ? pageHref(value, kind, trailingSlash) : value, external: false };
  }
  let parsed: URL;
  try { parsed = new URL(value); } catch { throw new Error("Folio list entry: invalid href " + JSON.stringify(value)); }
  if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("Folio list entry: unsupported href " + JSON.stringify(value));
  }
  return { href: parsed.href, external: true, target: target === "_self" ? "_self" : "_blank" };
}

export function resolveEntryList({
  entries, headingLevel = "h2", variant = "editorial", showNumbers = true,
  numberOffset = 0, tagLinks, rowOptions,
}: FolioEntryListProps, trailingSlash = false) {
  function part(value: FolioEntryTagLink) {
    return { label: value.label, link: listDestination(value.href, "_self", "link", trailingSlash) };
  }

  if (headingLevel !== "h2" && headingLevel !== "h3") throw new Error("Invalid Folio list heading");
  const shelf = variant === "shelf";
  const hasCovers = shelf && entries.some(row => Boolean(row.cover));
  const classes = [
    "folio-entry-list", shelf && "folio-entry-list--shelf",
    hasCovers && "folio-entry-list--covers", !showNumbers && "folio-entry-list--unnumbered",
  ].filter(Boolean).join(" ");
  const rows = entries.map((row, index) => {
    const entry = "href" in row ? row : undefined;
    const path = "path" in row ? row.path : row.href;
    const link = listDestination(path, entry?.target, entry ? "link" : "route", trailingSlash);
    const options = rowOptions?.(row, numberOffset + index);
    const raw = options?.meta ?? entry?.meta;
    const meta = (typeof raw === "string" ? (raw ? [raw] : []) : raw ?? [])
      .map(item => typeof item === "string" ? item : part(item));
    const tags = (tagLinks?.get(path) ?? []).map(part);
    return {
      row, link, tags, meta, key: row.id || link.href,
      titleLang: options?.titleLang ?? entry?.titleLang,
      group: options?.group ?? entry?.group,
      split: tags.length > 0 || meta.some(item => typeof item !== "string"),
      category: shelf ? row.category : undefined,
      number: showNumbers ? String(numberOffset + index + 1).padStart(2, "0") : undefined,
      coverAlt: entry?.coverAlt ?? row.title + " 封面",
    };
  });
  return { headingLevel, classes, hasCovers, rows };
}
