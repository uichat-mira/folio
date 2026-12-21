import { FolioEntryList, type FolioEntryListProps } from "./EntryList";

import { FolioListPagination } from "./ListPagination";
import { paginateFolioList, type FolioListPaginationOptions } from "../../core/list-pagination";

export type FolioListPageProps = FolioEntryListProps & {
  title: string;
  description?: string;
  /** Optional section marker, e.g. "BOOKS / 书架". */
  eyebrow?: string;
  className?: string;
  pagination?: FolioListPaginationOptions;
};

/**
 * Public, theme-aware list page that can render internal Folio documents
 * or external publications. Consumers own the data and route; Folio owns
 * the consistent page composition and CSS tokens.
 */
export function FolioListPage({
  title,
  description,
  eyebrow,
  className,
  pagination,
  ...list
}: FolioListPageProps) {
  const page = paginateFolioList(list.entries, pagination);
  if (!page) return null;
  return (
    <main className={["folio-home folio-collection-page folio-list-page", className].filter(Boolean).join(" ")}>
      <header className="folio-journal-hero folio-collection-hero folio-list-page-heading">
        {eyebrow ? <span className="folio-journal-kicker">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </header>
      <FolioEntryList {...list} entries={page.entries} numberOffset={(list.numberOffset ?? 0) + page.offset} />
      <FolioListPagination page={page} />
    </main>
  );
}
