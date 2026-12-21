import { listDestination, resolveEntryList, type FolioEntryListProps } from "../core/entry-list";
import { paginateFolioList, type FolioListPaginationOptions } from "../core/list-pagination";
import { folioEscapeHtml as esc } from "./html";
import { folioStaticHref } from "../core/paths";

export type FolioStaticEntryListOptions = FolioEntryListProps & {
  base?: string;
  trailingSlash?: boolean;
  /** As in FolioListPage, hrefForPage supplies final, base-aware URLs. */
  pagination?: FolioListPaginationOptions;
};

export function renderFolioStaticEntryList({ base = "/", trailingSlash, pagination, ...props }: FolioStaticEntryListOptions): string {
  const page = paginateFolioList(props.entries, pagination);
  if (!page) return "";
  if (!page.entries.length) return props.emptyMessage ? `<p class="folio-collection-empty">${esc(props.emptyMessage)}</p>` : "";
  const { classes, headingLevel, rows, hasCovers } = resolveEntryList({
    ...props, entries: page.entries, numberOffset: (props.numberOffset ?? 0) + page.offset,
  });
  const anchor = (cls: string, link: ReturnType<typeof listDestination>, content: string, attrs = "", kind?: "route") => {
    const target = link.target === "_blank" ? ' target="_blank" rel="noopener noreferrer"' :
      link.target === "_self" ? ' target="_self"' : "";
    return `<a class="${cls}"${attrs} href="${esc(folioStaticHref(base, link.href, kind, trailingSlash))}"${target}>${content}</a>`;
  };
  const entries = rows.map(({ row, link, tags, meta, number, category, titleLang, group, split, coverAlt }) => {
    const kind = "path" in row ? "route" : undefined;
    const title = split ? anchor("folio-entry-link", link, esc(row.title), "", kind) : esc(row.title);
    const lang = titleLang === undefined ? "" : ` lang="${esc(titleLang)}"`;
    const marker = group === undefined ? "" : ` data-group="${esc(group)}"`;
    const image = hasCovers && row.cover
      ? `<img class="folio-entry-cover" src="${esc(folioStaticHref(base, row.cover, "asset"))}" alt="${esc(coverAlt)}" loading="lazy" decoding="async">` : "";
    const inner = (number ? `<span class="folio-entry-number" aria-hidden="true">${esc(number)}</span>` : "") +
      (hasCovers ? `<span class="folio-entry-cover-slot">${image}</span>` : "") +
      '<div class="folio-entry-copy">' +
      (category ? `<span class="folio-entry-category">${esc(category)}</span>` : "") +
      (row.date ? `<time class="folio-entry-date" datetime="${esc(row.date)}">${esc(row.date)}</time>` : "") +
      `<${headingLevel} class="folio-entry-title"${lang}>${title}</${headingLevel}>` +
      (row.description ? `<p class="folio-entry-description">${esc(row.description)}</p>` : "") +
      (meta.length ? '<p class="folio-entry-meta">' + meta.map(item => typeof item === "string"
        ? esc(item) : anchor("folio-entry-meta-link", item.link, esc(item.label))).join("") + "</p>" : "") +
      (tags.length ? '<span class="folio-entry-tags">' + tags.map(tag =>
        anchor("folio-entry-tag", tag.link, esc(tag.label))).join("") + "</span>" : "") +
      '</div><span class="folio-entry-arrow" aria-hidden="true">↗</span>';
    return split ? `<div class="folio-entry"${marker}>${inner}</div>` : anchor("folio-entry", link, inner, marker, kind);
  }).join("");
  const list = `<div class="${classes}">${entries}</div>`;
  if (page.pageCount <= 1) return list;
  const href = (path: string) => esc(listDestination(path).href);
  return list + '<nav class="folio-list-pagination" aria-label="列表分页">' +
    (page.previous ? `<a href="${href(page.previous)}" rel="prev">上一页</a>` : "") +
    `<a href="${href(page.current)}" aria-current="page">第 ${page.number} 页 / 共 ${page.pageCount} 页</a>` +
    (page.next ? `<a href="${href(page.next)}" rel="next">下一页</a>` : "") + "</nav>";
}
