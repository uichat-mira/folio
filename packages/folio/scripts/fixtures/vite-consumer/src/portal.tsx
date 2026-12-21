import { createRoot } from "react-dom/client";
import { Link } from "react-router-dom";
import { FolioApp, FolioArticleReader, FolioEntryList, parseFolioDoc } from "@uichat-mira/folio";
import "@uichat-mira/folio/styles.css";

const directory = new URLSearchParams(location.search).has("directory");
const doc = parseFolioDoc("blogs/essay.md", "---\ntitle: Evening notes\n---\n# Evening notes\n\nThe last paragraph.");
const entries = [
  { title: "Embedded", href: "/portal/read" },
  { title: "Built-in", href: doc.path },
];
const list = <main><h1>Portal</h1><FolioEntryList entries={entries} /></main>;
const reader = <main>
  <FolioArticleReader as="article" doc={doc} bodyAttributes={{ id: "portal-body" }}
    footer={<Link to="/portal/">Back</Link>} />
</main>;

createRoot(document.getElementById("root")!).render(
  <FolioApp config={{ title: "Portal", description: "Notes", ...(directory ? { trailingSlash: true } : {}) }} docs={[doc]}
    basePath={import.meta.env.BASE_URL}
    slots={{ pages: [{ path: "/portal", element: list }, { path: "/portal/read", element: reader }] }} />,
);
