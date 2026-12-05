import { useRef, type ReactNode } from "react";
import { FolioDocumentBody } from "../document-body";
import type { FolioDoc } from "../types";
import { FolioToc } from "./toc";

export type FolioArticleReaderProps = {
  doc: FolioDoc;
  /** Optional article chrome, such as category tags, before the article title. */
  beforeTitle?: ReactNode;
  /** Replace Folio's byline. Pass null to omit it; undefined uses the default. */
  metadata?: ReactNode;
  /** Replace only the Markdown body, for consumers with a prepared body. */
  children?: ReactNode;
  /** Site-specific credits, adjacent article links, or other after-body content. */
  footer?: ReactNode;
  mobileTocTitle?: string;
  desktopTocTitle?: string;
};

/** Article layout and outline for FolioApp or a consumer-owned router. */
export function FolioArticleReader({
  doc, beforeTitle, metadata, children, footer, mobileTocTitle, desktopTocTitle,
}: FolioArticleReaderProps) {
  const mobileTocRef = useRef<HTMLDetailsElement>(null);
  const hasOutline = doc.headings.length > 0;
  const article = (
    <main className={"folio-doc-page" + (hasOutline ? " folio-article-main" : "")}>
      {beforeTitle}
      <FolioDocumentBody doc={doc} metadata={metadata}>{children}</FolioDocumentBody>
      {footer}
    </main>
  );
  if (!hasOutline) return article;
  return (
    <div className="folio-article-layout">
      <details ref={mobileTocRef} className="folio-article-mobile-toc">
        <summary>本页目录</summary>
        <FolioToc headings={doc.headings} title={mobileTocTitle} onNavigate={() => {
          if (mobileTocRef.current) mobileTocRef.current.open = false;
        }} />
      </details>
      {article}
      <FolioToc headings={doc.headings} title={desktopTocTitle} />
    </div>
  );
}
