import type { ReactNode } from "react";
import { useHref, useInRouterContext } from "react-router-dom";
import { FolioMarkdown } from "./markdown-react";
import { FolioDocMeta } from "./ui/doc-meta";
import type { FolioDoc } from "./types";

function RoutedDocumentMarkdown({ source }: { source: string }) {
  const contentBasePath = useHref("/");
  return <FolioMarkdown source={source} options={{ removeH1: true, contentBasePath }} />;
}

/**
 * Shared reading content; outer shells own navigation and footers.
 * An explicit child replaces only the Markdown body, never document metadata.
 */
export function FolioDocumentBody({
  doc,
  children,
  metadata,
}: {
  doc: FolioDoc;
  children?: ReactNode;
  metadata?: ReactNode;
}) {
  const inRouter = useInRouterContext();
  return (
    <>
      <h1>{doc.title}</h1>
      {doc.description ? <p className="folio-lede">{doc.description}</p> : null}
      {metadata === undefined ? <FolioDocMeta doc={doc} /> : metadata}
      {children ?? (inRouter
        ? <RoutedDocumentMarkdown source={doc.body} />
        : <FolioMarkdown source={doc.body} options={{ removeH1: true }} />)}
    </>
  );
}
