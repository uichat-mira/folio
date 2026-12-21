import { FolioEntryList, type FolioListRow, type FolioListRowOptions } from "@uichat-mira/folio";
import { paginateFolioList, renderFolioStaticEntryList, type FolioStaticEntryListOptions } from "@uichat-mira/folio/vite";

const entries: FolioListRow[] = [
  { title: "Essay", href: "/essay", meta: ["By ", { label: "One", href: "/authors/one" }] },
  { title: "Archive", href: "/archive", meta: "10 articles" },
];
const options = {
  entries, headingLevel: "h3", variant: "shelf",
  rowOptions: (row: FolioListRow): FolioListRowOptions => ({ group: row.category, titleLang: "en" }),
} satisfies FolioStaticEntryListOptions;
export const page = paginateFolioList(entries);
export const html = renderFolioStaticEntryList({ ...options, base: "/library/" });
export const list = <FolioEntryList {...options} />;
