import { FolioArticleReader, type FolioDoc, type FolioReaderOptions } from "@uichat-mira/folio";
import { renderFolioStaticArticleReader, renderFolioStaticDocumentBody } from "@uichat-mira/folio/vite";

const options = {
  as: "article", bodyAs: "div", bodyAttributes: { id: "prose", "data-article-body": "" },
  mobileTocSummary: "Sections",
} satisfies FolioReaderOptions;

export function renderReaders(doc: FolioDoc) {
  return {
    react: <main><FolioArticleReader doc={doc} {...options} /></main>,
    html: renderFolioStaticArticleReader(doc, { ...options, metadataHtml: "<address>Byline</address>" }),
    body: renderFolioStaticDocumentBody(doc, undefined, undefined, options),
  };
}
