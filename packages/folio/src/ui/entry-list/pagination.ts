export type FolioListPaginationOptions = {
  /** One-based page number. The caller supplies a real, renderable route. */
  page: number;
  pageSize: number;
  hrefForPage: (page: number) => string;
};

export type FolioListPageNavigation = {
  number: number;
  pageCount: number;
  current: string;
  previous?: string;
  next?: string;
  offset: number;
};

export type FolioListPageData<Entry> = FolioListPageNavigation & {
  entries: readonly Entry[];
};

/**
 * Preserve the caller's order and filtering. When enabled, a missing page
 * returns null rather than duplicating a real page at an invalid URL.
 * Use the same function when enumerating static routes and rendering React.
 */
export function paginateFolioList<Entry>(
  entries: readonly Entry[],
  pagination?: FolioListPaginationOptions,
): FolioListPageData<Entry> | null {
  if (!pagination) return { entries, number: 1, pageCount: 1, current: "", offset: 0 };

  const { page, pageSize, hrefForPage } = pagination;
  if (!Number.isSafeInteger(pageSize) || pageSize < 1) {
    throw new RangeError("Folio list page size must be a positive integer");
  }
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  if (!Number.isSafeInteger(page) || page < 1 || page > pageCount) return null;
  const offset = (page - 1) * pageSize;
  return {
    entries: entries.slice(offset, offset + pageSize),
    number: page,
    pageCount,
    current: hrefForPage(page),
    previous: page > 1 ? hrefForPage(page - 1) : undefined,
    next: page < pageCount ? hrefForPage(page + 1) : undefined,
    offset,
  };
}
