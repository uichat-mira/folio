import { TrailingSlash } from "./ui/RouteLink";
import { folioNavHref, pageHref } from "./core/paths";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { normalizeBasePath } from "./core/config";
import { FolioAppearanceProvider, useFolioAppearance } from "./ui/appearance-react";
import { FolioHome } from "./ui/home/FolioHome";
import { FolioHeader } from "./ui/header";
import { FolioFooter } from "./ui/footer";
import { resolveFolioReaderKind, shouldShowFolioPageFooter } from "./ui/page-presentation";
import { FolioDocsShell } from "./docs-shell";
import { FolioNavigationStateProvider } from "./ui/tree-nav/NavigationState";

import { DocumentBase, FolioDocumentBody } from "./document-body";
import { FolioArticleReader } from "./ui/article-reader";
import { createFolioDocsSource, createFolioSearch } from "./ui/search";
import {
  folioCollectionIndexes,
  normalizeFolioCollectionPath,
  selectFolioCollectionDocs,
  assertNoFolioCollectionConflicts,
  type FolioCollectionIndex,
} from "./core/collection-index";
import { FolioEntryList, type FolioEntryTagLink } from "./ui/entry-list";
import {
  FolioArchiveCategoryRow,
  FolioArticleArchivePage,
  FolioArticleTags,
} from "./ui/article-archive";
import { buildFolioArticleArchiveModel, type FolioArticleArchiveCollection } from "./core/archive-routes";
import type { FolioArticleArchiveGroup } from "./core/article-archive";
import type { FolioDoc, FolioConfig } from "./types";
import type {
  FolioAppProps,
  FolioSlots,
  FolioUiOptions,
} from "./ui-types";

function DocumentPage({
  doc,
  footer,
  tags,
}: {
  doc: FolioDoc;
  footer?: ReactNode;
  tags?: readonly FolioEntryTagLink[];
}) {
  if (doc.type === "article") {
    return <FolioArticleReader doc={doc} beforeTitle={<FolioArticleTags links={tags} />} footer={footer} />;
  }
  return (
    <main className="folio-doc-page">
      <FolioDocumentBody doc={doc} />
      {footer}
    </main>
  );
}

function Home({
  docs,
  config,
  custom,
}: {
  docs: FolioDoc[];
  config: FolioConfig;
  custom?: ReactNode;
}) {
  if (custom) return <>{custom}</>;
  return <FolioHome config={config} docs={docs} />;
}

function CollectionIndex({
  docs,
  collection,
  categories,
  tagLinks,
}: {
  docs: FolioDoc[];
  collection: FolioCollectionIndex;
  categories?: FolioArticleArchiveCollection["index"]["categories"];
  tagLinks?: ReadonlyMap<string, readonly FolioEntryTagLink[]>;
}) {
  // Category switching is one layer: the chips filter this list in place and
  // never change the route. Archive URLs stay available to crawlers, new-tab
  // links and the no-JS static collection page.
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const categoryRowRef = useRef<HTMLElement>(null);
  const resetScroll = useRef(false);
  const activeCategory = categories?.find(
    (group) => group.id === activeCategoryId,
  );
  const entries = activeCategory?.docs ?? selectFolioCollectionDocs(docs, collection.path);

  // A shorter filtered list otherwise clamps the reader near the footer. Once
  // the new list is committed, bring its beginning back under the sticky
  // header + category row, but never jump down when the reader is already above
  // the list (for example while clicking chips at the top of the page).
  useLayoutEffect(() => {
    if (!resetScroll.current) return;
    resetScroll.current = false;
    const list = listRef.current;
    const row = categoryRowRef.current;
    if (!list || !row) return;
    const stickyTop = Number.parseFloat(getComputedStyle(row).top) || 0;
    const target =
      window.scrollY +
      list.getBoundingClientRect().top -
      stickyTop -
      row.getBoundingClientRect().height -
      12;
    if (target >= window.scrollY) return;
    window.scrollTo({
      top: target,
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
        ? "auto"
        : "smooth",
    });
  }, [activeCategoryId]);

  const selectCategory = (group: FolioArticleArchiveGroup | null) => {
    const next = group?.id ?? null;
    if (next === activeCategoryId) return;
    resetScroll.current = true;
    setActiveCategoryId(next);
  };

  return (
    <main className="folio-home folio-collection-page">
      <header className="folio-journal-hero folio-collection-hero">
        <span className="folio-journal-kicker">COLLECTION</span>
        <h1>{collection.title}</h1>
        {collection.description ? <p>{collection.description}</p> : null}
      </header>
      <FolioArchiveCategoryRow
        collection={collection}
        groups={categories ?? []}
        activeId={activeCategory?.id ?? null}
        onSelect={selectCategory}
        rowRef={categoryRowRef}
      />
      <div ref={listRef}>
        {entries.length ? (
          <FolioEntryList
            entries={entries}
            headingLevel="h2"
            tagLinks={tagLinks}
          />
        ) : (
          <p className="folio-collection-empty">{collection.emptyMessage}</p>
        )}
      </div>
    </main>
  );
}

function NotFound({ searchEnabled, onSearch }: { searchEnabled: boolean; onSearch: () => void }) {
  return (
    <main className="folio-not-found">
      <span>404</span>
      <h1>这条路径没有内容</h1>
      <p>页面可能已经移动、删除，或者地址输入有误。</p>
      <div>
        <Link to="/" className="folio-button folio-button--primary">返回首页</Link>
        {searchEnabled ? (
          <button type="button" className="folio-button" onClick={onSearch}>搜索内容</button>
        ) : null}
      </div>
    </main>
  );
}

function Shell({
  config,
  docs,
  slots,
  ui,
}: Omit<FolioAppProps, "basePath">) {
  assertNoFolioCollectionConflicts(docs, config);
  const location = useLocation();
  // Opt-in only: without `collections[].archive` this model has no routes,
  // no tag links and no category rows, so existing consumers are unchanged.
  const archive = useMemo(
    () => buildFolioArticleArchiveModel(docs, config),
    [docs, config],
  );
  // Custom list pages share the Folio shell; duplicate route ownership is
  // rejected rather than silently hiding a document or a collection.
  const customPagePaths = new Set<string>();
  const ownedPaths = new Set([
    "/",
    ...docs.map((doc) => folioNavHref(doc.path)),
    ...folioCollectionIndexes(config).map((collection) => collection.path),
    ...archive.routes.map((route) => route.path),
  ]);
  for (const page of slots?.pages ?? []) {
    const path = normalizeFolioCollectionPath(page.path);
    if (ownedPaths.has(path) || customPagePaths.has(path)) {
      throw new Error("folio custom page route conflict: " + JSON.stringify(path));
    }
    customPagePaths.add(path);
  }

  const current = docs.find((doc) => folioNavHref(doc.path) === folioNavHref(location.pathname));
  const navigation = config.navigation ?? [
    { label: "文档", href: "/docs" },
    { label: "博客", href: "/blogs" },
  ];
  const searchEnabled = ui?.search !== false;
  const themeEnabled = ui?.theme !== false;
  const shareEnabled = ui?.share !== false;
  const docsShellEnabled = ui?.docsShell !== false;
  // The same page presentation decision owns both footer surfaces.
  // Content type is resolved once into a reader kind, not reinterpreted here.
  const footerVisible = (doc?: FolioDoc) => shouldShowFolioPageFooter(
    resolveFolioReaderKind(doc, docsShellEnabled),
    ui?.footerOnDocs,
  );
  const showSiteFooter = footerVisible(current);
  const { effectiveScheme, setScheme } = useFolioAppearance();
  const search = useRef<ReturnType<typeof createFolioSearch> | null>(null);
  const navigate = useNavigate();
  const source = ui?.searchSource;
  useEffect(() => {
    if (!searchEnabled) return;
    const instance = createFolioSearch({
      source: source ?? createFolioDocsSource(docs),
      onNavigate: source ? undefined : item => navigate(pageHref(item.href, "route", config.trailingSlash)),
    });
    search.current = instance;
    return () => {
      instance.destroy();
      search.current = null;
    };
  }, [searchEnabled, source, docs, navigate, config.trailingSlash]);
  useEffect(() => {
    search.current?.close();
    window.scrollTo(0, 0);
  }, [location.pathname]);

  function openSearch() {
    search.current?.open();
  }

  return (
    <div className="folio-shell">
      <FolioHeader
        config={config}
        navigation={navigation}
        docs={docs}
        currentDoc={current}
        searchEnabled={searchEnabled}
        themeEnabled={themeEnabled}
        shareEnabled={shareEnabled}
        darkMode={effectiveScheme === "dark"}
        onSearch={openSearch}
        onToggleTheme={() => setScheme(effectiveScheme === "dark" ? "light" : "dark")}
        brand={slots?.headerBrand}
        actions={slots?.headerActions}
      />

      <div className="folio-content">
        <Routes>
          <Route
            path="/"
            element={
              <Home
                docs={docs}
                config={config}
                custom={slots?.home}
              />
            }
          />
          {(slots?.pages ?? []).map((page) => (
            <Route key={page.path} path={page.path} element={page.element} />
          ))}
          {folioCollectionIndexes(config).map((collection) => (
            <Route
              key={collection.path}
              path={collection.path}
              element={
                <CollectionIndex
                  docs={docs}
                  collection={collection}
                  categories={archive.byCollection.get(collection.path)?.index.categories}
                  tagLinks={
                    archive.byCollection.has(collection.path)
                      ? archive.tagsByDoc
                      : undefined
                  }
                />
              }
            />
          ))}
          {archive.routes.map((route) => (
            <Route
              key={route.path}
              path={route.path}
              element={
                <FolioArticleArchivePage
                  collection={route.collection}
                  group={route.group}
                  tagLinks={archive.tagsByDoc}
                />
              }
            />
          ))}
          {docs.map((doc) => {
            const reader = resolveFolioReaderKind(doc, docsShellEnabled);
            const articleFooter = footerVisible(doc) ? slots?.articleFooter : undefined;
            return (
              <Route
                key={doc.path}
                path={folioNavHref(doc.path)}
                element={
                  reader === "document" ? (
                    <FolioDocsShell
                      doc={doc}
                      docs={docs}
                      footer={articleFooter}
                      renderNav={slots?.navigation}
                      renderToc={slots?.docToc}
                    />
                  ) : (
                    <DocumentPage
                      doc={doc}
                      footer={articleFooter}
                      tags={archive.tagsByDoc.get(doc.path)}
                    />
                  )
                }
              />
            );
          })}
          <Route
            path="*"
            element={
              <NotFound
                searchEnabled={searchEnabled}
                onSearch={openSearch}
              />
            }
          />
        </Routes>
        {showSiteFooter ? (
          slots?.footer !== undefined ? slots.footer : (
            <FolioFooter footer={config.footer} siteTitle={config.title} />
          )
        ) : null}
      </div>
    </div>
  );
}

export function FolioApp({
  config,
  docs,
  basePath = "/",
  slots,
  ui,
}: FolioAppProps) {
  const basename = normalizeBasePath(basePath);

  return (
    <BrowserRouter basename={basename === "/" ? undefined : folioNavHref(basename)}>
      <FolioNavigationStateProvider>
        <FolioAppearanceProvider config={config} ui={ui}>
          <DocumentBase.Provider value={basename}>
            <TrailingSlash.Provider value={config.trailingSlash ?? false}>
              <Shell config={config} docs={docs} slots={slots} ui={ui} />
            </TrailingSlash.Provider>
          </DocumentBase.Provider>
        </FolioAppearanceProvider>
      </FolioNavigationStateProvider>
    </BrowserRouter>
  );
}
