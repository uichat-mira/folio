import { createFolioAppearanceStore, enhanceFolioHeader } from "@uichat-mira/folio/shell";
import { createFolioSearch } from "@uichat-mira/folio/search";
import "@uichat-mira/folio/styles/tokens.css";
import "@uichat-mira/folio/styles/header.css";
import "@uichat-mira/folio/styles/footer.css";
import "@uichat-mira/folio/styles/list.css";
import "@uichat-mira/folio/styles/reader.css";
import "@uichat-mira/folio/styles/markdown.css";
import "@uichat-mira/folio/styles/search.css";

const root = document.querySelector<HTMLElement>(".folio-scope")!;
const appearance = createFolioAppearanceStore();
appearance.mount(root);
const search = createFolioSearch({
  root,
  async source(query, { signal }) {
    const response = await fetch(import.meta.env.BASE_URL + "titles.json", { signal });
    if (!response.ok) throw Error("Cannot load titles");
    const items: { title: string; href: string }[] = await response.json();
    return { items: items.filter(item => item.title.includes(query)) };
  },
});
enhanceFolioHeader(root.querySelector("header")!, {
  appearance, onSearch: search.open, share: { title: document.title },
});
