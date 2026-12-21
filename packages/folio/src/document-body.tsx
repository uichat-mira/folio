import { readerBody, type FolioReaderBodyOptions } from "./core/article-reader";
import { createContext, useContext, type ReactNode } from "react";
import { TrailingSlash } from "./ui/RouteLink";
import { FolioMarkdown } from "./markdown-react";
import { FolioDocMeta } from "./ui/doc-meta";
import type { FolioDoc } from "./types";

export const DocumentBase = createContext<string | undefined>(undefined);

/**
 * Shared reading content; outer shells own navigation and footers.
 * An explicit child replaces only the Markdown body, never document metadata.
 */
export function FolioDocumentBody({
  doc,
  children,
  metadata,
  ...options
}: FolioReaderBodyOptions & {
  doc: FolioDoc;
  children?: ReactNode;
  metadata?: ReactNode;
}) {
  const trailingSlash = useContext(TrailingSlash);
  const staticBase = useContext(DocumentBase);
  const { bodyAs: Body, attributes } = readerBody(options);
  const content = children == null
    ? <FolioMarkdown as={Body} {...attributes} source={doc.body} options={{ removeH1: true, staticBase, trailingSlash }} />
    : options.bodyAs || options.bodyAttributes
      ? <Body className="folio-markdown" {...attributes}>{children}</Body>
      : children;
  return (
    <>
      <h1>{doc.title}</h1>
      {doc.description ? <p className="folio-lede">{doc.description}</p> : null}
      {metadata === undefined ? <FolioDocMeta doc={doc} /> : metadata}
      {content}
    </>
  );
}
