import type { MouseEvent, Ref } from "react";
import { Link } from "react-router-dom";
import { folioNavHref } from "../../core/paths";
import { folioArticleArchiveRoutePath } from "../../core/archive-routes";
import type { FolioArticleArchiveGroup } from "../../core/article-archive";
import type { FolioCollectionIndex } from "../../core/collection-index";
import { FolioEntryList, type FolioEntryTagLink } from "../entry-list";

/**
 * Compact category entry row for an opted-in collection index page.
 *
 * The anchors keep real archive URLs so modified clicks, middle clicks, no-JS
 * static pages and crawlers still reach the archive routes. When `onSelect` is
 * provided, a plain left click switches the surrounding list in place instead
 * of navigating, which is what makes the row behave as one filter layer.
 */
export function FolioArchiveCategoryRow({
  collection,
  groups,
  activeId,
  onSelect,
  rowRef,
}: {
  collection: FolioCollectionIndex;
  groups: readonly FolioArticleArchiveGroup[];
  /** Active category id, or null/undefined for the unfiltered collection. */
  activeId?: string | null;
  /** Enables in-place filtering; omit to keep every chip a normal link. */
  onSelect?: (group: FolioArticleArchiveGroup | null) => void;
  /** Sticky row handle, used to measure the offset for scroll resets. */
  rowRef?: Ref<HTMLElement>;
}) {
  if (!groups.length) return null;

  const select = (
    event: MouseEvent<HTMLAnchorElement>,
    group: FolioArticleArchiveGroup | null,
  ) => {
    if (!onSelect) return;
    // Modifier and non-primary clicks keep the browser's normal link behavior.
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    onSelect(group);
  };

  return (
    <nav ref={rowRef} className="folio-archive-row" aria-label={`${collection.title}分类归档`}>
      <ul className="folio-archive-row__list">
        <li>
          <Link
            className="folio-archive-chip"
            to={folioNavHref(collection.path)}
            aria-current={activeId ? undefined : "true"}
            onClick={onSelect ? (event) => select(event, null) : undefined}
          >
            全部
          </Link>
        </li>
        {groups.map((group) => (
          <li key={group.id}>
            <Link
              className="folio-archive-chip"
              to={folioNavHref(
                folioArticleArchiveRoutePath(collection.path, "category", group.slug),
              )}
              aria-current={group.id === activeId ? "true" : undefined}
              onClick={onSelect ? (event) => select(event, group) : undefined}
            >
              {group.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Clickable tag row used by Article cards and the Article metadata area. */
export function FolioArticleTags({
  links,
  label = "标签",
}: {
  links: readonly FolioEntryTagLink[] | undefined;
  label?: string;
}) {
  if (!links?.length) return null;
  return (
    <nav className="folio-article-tags" aria-label="文章标签">
      <span className="folio-article-tags__label">{label}</span>
      {links.map((link) => (
        <Link className="folio-article-tag" to={folioNavHref(link.href)} key={link.href}>
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * One default archive page. It deliberately reuses the collection page shell
 * and entry list so the archive stays part of the existing reading surface
 * rather than becoming a second navigation system.
 */
export function FolioArticleArchivePage({
  collection,
  group,
  tagLinks,
}: {
  collection: FolioCollectionIndex;
  group: FolioArticleArchiveGroup;
  tagLinks: ReadonlyMap<string, readonly FolioEntryTagLink[]>;
}) {
  const category = group.kind === "category";
  return (
    <main className="folio-home folio-collection-page folio-archive-page">
      <header className="folio-journal-hero folio-collection-hero">
        <span className="folio-journal-kicker">
          {category ? "CATEGORY ARCHIVE" : "TAG ARCHIVE"} · {group.docs.length} ARTICLES
        </span>
        <h1>{group.title}</h1>
        <p>
          {collection.title} · {category ? "分类" : "标签"}归档 · 共 {group.docs.length} 篇文章
        </p>
        <Link className="folio-archive-back" to={folioNavHref(collection.path)}>
          返回{collection.title} <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <FolioEntryList entries={group.docs} headingLevel="h2" tagLinks={tagLinks} />
    </main>
  );
}
