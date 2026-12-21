import { readerBody, type FolioReaderBodyOptions } from "./core/article-reader";
import type { ReactNode } from "react";
import { FolioMarkdown } from "./markdown-react";
import { FolioDocMeta } from "./ui/doc-meta";
import type { FolioDoc } from "./types";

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
  const { bodyAs: Body, attributes } = readerBody(options);
  const content = children == null
    ? <FolioMarkdown as={Body} {...attributes} source={doc.body} options={{ removeH1: true }} />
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
