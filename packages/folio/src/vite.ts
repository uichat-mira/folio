export { folioStaticHref } from "./core/paths";
export type { FolioReaderAttributes, FolioReaderBodyOptions, FolioReaderOptions } from "./core/article-reader";
// Public `@uichat-mira/folio/vite` entry and one of the two tsup inputs.
//
// The implementation lives in src/build/vite-adapter.ts (Build/Adapter layer).
// This module exists only to keep the published entry path, the runtime/type
// export surface and dist/vite.d.ts stable while the adapter owns the code
// (FOL-031 / Issue #130). Do not add behavior here: a second implementation
// would let the tested adapter drift from the published one.
export {
  folio,
  folioAbsoluteAssetUrl,
  folioAbsoluteRouteUrl,
  folioEscapeHtml,
  folioVirtualModule,
  renderFolioStaticHome,
  renderFolioStaticProjectShell,
  renderFolioStaticPageNav,
  renderFolioStaticDocMeta,
  renderFolioStaticDocumentBody,
  renderFolioStaticArticleReader,
  renderFolioStaticTreeNav,
  renderFolioStaticToc,
  renderFolioStaticHtml,
  writeFolioStaticSite,
} from "./build/vite-adapter";
export type {
  FolioContentManifest,
  FolioPluginOptions,
  FolioStaticArticleReaderOptions,
  FolioStaticBuildContext,
  FolioStaticBuildOptions,
  FolioStaticFeedOptions,
  FolioStaticHomeOverride,
  FolioStaticImageMetadata,
  FolioStaticPageNavOptions,
  FolioStaticTreeNavOptions,
  FolioStaticRoute,
} from "./build/vite-adapter";
export { renderFolioStaticHeader, renderFolioStaticFooter } from "./build/static-shell";
export type { FolioStaticHeaderOptions } from "./build/static-shell";
export { renderFolioStaticEntryList } from "./build/static-list";
export type { FolioStaticEntryListOptions } from "./build/static-list";
export { paginateFolioList } from "./core/list-pagination";
export type { FolioListPageData, FolioListPageNavigation, FolioListPaginationOptions } from "./core/list-pagination";
export type { FolioListEntry, FolioListRow, FolioEntryMetaPart, FolioListRowOptions } from "./core/entry-list";
