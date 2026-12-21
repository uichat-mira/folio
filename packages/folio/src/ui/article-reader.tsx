import { articleLayout, type FolioReaderOptions } from "../core/article-reader";
import { useRef, type ReactNode } from "react";
import { FolioDocumentBody } from "../document-body";
import type { FolioDoc } from "../types";
import { FolioToc } from "./toc";

export type FolioArticleReaderProps = FolioReaderOptions & {
  doc: FolioDoc;
  /** Optional article chrome, such as category tags, before the article title. */
  beforeTitle?: ReactNode;
  /** Replace Folio's byline. Pass null to omit it; undefined uses the default. */
  metadata?: ReactNode;
  /** Replace only the Markdown body, for consumers with a prepared body. */
  children?: ReactNode;
  /** Site-specific credits, adjacent article links, or other after-body content. */
  footer?: ReactNode;
};

/** Article layout and outline for FolioApp or a consumer-owned router. */
export function FolioArticleReader({
  doc, beforeTitle, metadata, children, footer, mobileTocTitle, desktopTocTitle, ...options
}: FolioArticleReaderProps) {
  const mobileTocRef = useRef<HTMLDetailsElement>(null);
  const { as: Root, bodyAs, hasOutline, mobileTocSummary } = articleLayout(options, doc.headings.length);
  const article = (
    <Root className={"folio-doc-page" + (hasOutline ? " folio-article-main" : "")}>
      {beforeTitle}
      <FolioDocumentBody doc={doc} metadata={metadata} bodyAs={bodyAs} bodyAttributes={options.bodyAttributes}>
        {children}
      </FolioDocumentBody>
      {footer}
    </Root>
  );
  if (!hasOutline) return article;
  return (
    <div className="folio-article-layout">
      <details ref={mobileTocRef} className="folio-article-mobile-toc">
        <summary>{mobileTocSummary}</summary>
        <FolioToc headings={doc.headings} title={mobileTocTitle} onNavigate={() => {
          if (mobileTocRef.current) mobileTocRef.current.open = false;
        }} />
      </details>
      {article}
      <FolioToc headings={doc.headings} title={desktopTocTitle} />
    </div>
  );
}
