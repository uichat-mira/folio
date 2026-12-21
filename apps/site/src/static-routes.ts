import {
  assertNoFolioCollectionConflicts,
  buildFolioArticleArchiveModel,
  folioArticleArchiveRoutePath,
  type FolioArticleArchiveModel,
  type FolioEntryTagLink,
  folioCollectionIndexes,
  folioNavHref,
  renderFolioMarkdown,
  selectFolioCollectionDocs,
  type FolioDoc,
  type FolioCollectionIndex,
  type FolioArticleArchiveGroup,
} from "@uichat-mira/folio";
import {
  folioEscapeHtml,
  folioStaticHref,
  renderFolioStaticEntryList,
  renderFolioStaticPageNav,
  renderFolioStaticDocumentBody,
  renderFolioStaticTreeNav,
  renderFolioStaticToc,
  type FolioStaticBuildContext,
  type FolioStaticRoute,
} from "@uichat-mira/folio/vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { HomePage } from "./HomePage";

function markdown(doc: FolioDoc, { base, config }: FolioStaticBuildContext): string {
  return renderFolioMarkdown(doc.body, { removeH1: true, staticBase: base, trailingSlash: config.trailingSlash });
}

function renderEntryList(
  context: FolioStaticBuildContext,
  docs: FolioDoc[],
  heading: "h2" | "h3",
  tagLinks?: ReadonlyMap<string, readonly FolioEntryTagLink[]>,
): string {
  return renderFolioStaticEntryList({ base: context.base, trailingSlash: context.config.trailingSlash, entries: docs, headingLevel: heading, tagLinks });
}

function renderDoc(context: FolioStaticBuildContext, doc: FolioDoc): string {
  return '<div class="folio-docs-runtime folio-docs-runtime--static"><div class="folio-docs-shell">' +
    renderFolioStaticTreeNav(context, doc) +
    '<main class="folio-doc-main">' +
    renderFolioStaticDocumentBody(doc, markdown(doc, context)) +
    renderFolioStaticPageNav(context, doc) +
    '</main>' + renderFolioStaticToc(doc.headings) + '</div></div>';
}

function renderArticle(
  context: FolioStaticBuildContext,
  doc: FolioDoc,
  archive: FolioArticleArchiveModel,
): string {
  const tagLinks = archive.tagsByDoc.get(doc.path) ?? [];
  const tags = tagLinks.length
    ? '<nav class="folio-article-tags" aria-label="文章标签">' +
      '<span class="folio-article-tags__label">标签</span>' +
      tagLinks
        .map(
          (link) =>
            '<a class="folio-article-tag" href="' +
            folioEscapeHtml(folioStaticHref(context.base, link.href, "route", context.config.trailingSlash)) +
            '">' +
            folioEscapeHtml(link.label) +
            "</a>",
        )
        .join("") +
      "</nav>"
    : "";
  const article = '<main class="folio-doc-page folio-article-main">' +
    tags +
    renderFolioStaticDocumentBody(doc, markdown(doc, context)) + '</main>';
  const toc = renderFolioStaticToc(doc.headings);
  if (!toc) return article;
  return '<div class="folio-article-layout">' +
    '<details class="folio-article-mobile-toc"><summary>本页目录</summary>' +
    toc + '</details>' + article + toc + '</div>';
}

function renderGeneric(context: FolioStaticBuildContext, doc: FolioDoc): string {
  return (
    '<main class="folio-prerender folio-prerender--' +
    folioEscapeHtml(doc.type) +
    '"><h1>' +
    folioEscapeHtml(doc.title) +
    "</h1>" +
    (doc.description ? "<p>" + folioEscapeHtml(doc.description) + "</p>" : "") +
    '<article class="folio-markdown">' +
    markdown(doc, context) +
    "</article></main>"
  );
}

// Pre-render the same public-API-only HomePage used by the client. Maintaining
// two separately handwritten home implementations previously made the static
// index.html stale after a client redesign.
function renderHome(context: FolioStaticBuildContext): string {
  const basename = context.base === "/" ? undefined : folioNavHref(context.base);
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { basename, initialEntries: [folioStaticHref(context.base, "/")] },
      createElement(HomePage, { docs: context.docs, trailingSlash: context.config.trailingSlash }),
    ),
  );
}

function renderCategoryRow(
  context: FolioStaticBuildContext,
  archive: FolioArticleArchiveModel,
  collectionPath: string,
  collectionTitle: string,
): string {
  const groups = archive.byCollection.get(collectionPath)?.index.categories ?? [];
  if (!groups.length) return "";
  return (
    '<nav class="folio-archive-row" aria-label="' +
    folioEscapeHtml(collectionTitle + "分类归档") +
    '"><ul class="folio-archive-row__list">' +
    '<li><a class="folio-archive-chip" href="' +
    folioEscapeHtml(folioStaticHref(context.base, collectionPath, "route", context.config.trailingSlash)) +
    '" aria-current="true">全部</a></li>' +
    groups
      .map(
        (group) =>
          '<li><a class="folio-archive-chip" href="' +
          folioEscapeHtml(folioStaticHref(context.base, folioArticleArchiveRoutePath(collectionPath, "category", group.slug), "route", context.config.trailingSlash)) +
          '">' +
          folioEscapeHtml(group.title) +
          "</a></li>",
      )
      .join("") +
    "</ul></nav>"
  );
}

function renderCollection(
  context: FolioStaticBuildContext,
  archive: FolioArticleArchiveModel,
  path: string,
  title: string,
  description: string,
  emptyMessage: string,
): string {
  const entries = selectFolioCollectionDocs(context.docs, path);
  const archiveCollection = archive.byCollection.get(path);
  return (
    '<main class="folio-home folio-collection-page"><header class="folio-journal-hero folio-collection-hero">' +
    '<span class="folio-journal-kicker">COLLECTION · ' +
    entries.length +
    " ENTRIES</span><h1>" +
    folioEscapeHtml(title) +
    "</h1>" +
    (description ? "<p>" + folioEscapeHtml(description) + "</p>" : "") +
    "</header>" +
    renderCategoryRow(context, archive, path, title) +
    (entries.length
      ? renderEntryList(
          context,
          entries,
          "h2",
          archiveCollection ? archive.tagsByDoc : undefined,
        )
      : '<p class="folio-collection-empty">' + folioEscapeHtml(emptyMessage) + "</p>") +
    "</main>"
  );
}

function siteArchiveDescription(
  collection: FolioCollectionIndex,
  group: FolioArticleArchiveGroup,
): string {
  return `${collection.title} · ${group.kind === "category" ? "分类" : "标签"}归档，共 ${group.docs.length} 篇文章。`;
}

function renderArchivePage(
  context: FolioStaticBuildContext,
  archive: FolioArticleArchiveModel,
  route: FolioArticleArchiveModel["routes"][number],
): string {
  const { collection, group } = route;
  const category = group.kind === "category";
  return (
    '<main class="folio-home folio-collection-page folio-archive-page">' +
    '<header class="folio-journal-hero folio-collection-hero">' +
    '<span class="folio-journal-kicker">' +
    (category ? "CATEGORY ARCHIVE" : "TAG ARCHIVE") +
    " · " +
    group.docs.length +
    " ARTICLES</span><h1>" +
    folioEscapeHtml(group.title) +
    "</h1><p>" +
    folioEscapeHtml(
      collection.title + " · " + (category ? "分类" : "标签") + "归档 · 共 " + group.docs.length + " 篇文章",
    ) +
    '</p><a class="folio-archive-back" href="' +
    folioEscapeHtml(folioStaticHref(context.base, collection.path, "route", context.config.trailingSlash)) +
    '">返回' +
    folioEscapeHtml(collection.title) +
    ' <span aria-hidden="true">↗</span></a></header>' +
    renderEntryList(context, group.docs, "h2", archive.tagsByDoc) +
    "</main>"
  );
}

export function buildFolioSiteStaticRoutes(
  context: FolioStaticBuildContext,
): FolioStaticRoute[] {
  assertNoFolioCollectionConflicts(context.docs, context.config);
  const archive = buildFolioArticleArchiveModel(context.docs, context.config);

  return [
    {
      path: "/",
      title: context.config.title,
      description: context.config.description,
      body: renderHome(context),
      type: "website",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "SoftwareSourceCode",
        name: context.config.title,
        description: context.config.description,
        codeRepository: context.config.github,
        programmingLanguage: ["TypeScript", "React"],
        runtimePlatform: "Vite",
      },
    },
    ...folioCollectionIndexes(context.config).map((collection) => ({
      path: collection.path,
      title: collection.title,
      description: collection.description,
      type: "website",
      body: renderCollection(
        context,
        archive,
        collection.path,
        collection.title,
        collection.description,
        collection.emptyMessage,
      ),
    })),
    ...archive.routes.map((route) => ({
      path: route.path,
      title: `${route.group.kind === "category" ? "分类" : "标签"}：${route.group.title}`,
      description: siteArchiveDescription(route.collection, route.group),
      type: "website",
      body: renderArchivePage(context, archive, route),
    })),
    ...context.docs.map((doc) => ({
      path: doc.path,
      title: doc.title,
      description: doc.description || context.config.description,
      body:
        doc.type === "doc"
          ? renderDoc(context, doc)
          : doc.type === "article"
            ? renderArticle(context, doc, archive)
            : renderGeneric(context, doc),
      type: doc.type === "article" ? "article" : "website",
      image: doc.cover,
      doc,
    })),
  ];
}
