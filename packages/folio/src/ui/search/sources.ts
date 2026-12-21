import { searchFolioDocs } from "../../core/search";
import type { FolioDoc } from "../../types";

export type FolioSearchItem = {
  title: string;
  href: string;
  /** Plain text, with optional literal <mark>…</mark> delimiters. */
  excerpt?: string;
};
export type FolioSearchPage = {
  items: FolioSearchItem[];
  next?: (signal: AbortSignal) => Promise<FolioSearchPage>;
};
export type FolioSearchSource = ((
  query: string, context: { limit: number; signal: AbortSignal },
) => FolioSearchPage | Promise<FolioSearchPage>) & { suggestions?: boolean };

export function createFolioDocsSource(docs: FolioDoc[]): FolioSearchSource {
  const source: FolioSearchSource = (query, { limit }) => {
    const matches = searchFolioDocs(docs, query, query ? docs.length : limit);
    function page(offset: number): FolioSearchPage {
      const end = offset + limit;
      return {
        items: matches.slice(offset, end).map(doc => ({
          title: doc.title, href: doc.path,
          excerpt: [doc.group, doc.description].filter(Boolean).join(" · "),
        })),
        next: end < matches.length ? async () => page(end) : undefined,
      };
    }
    return page(0);
  };
  return Object.assign(source, { suggestions: true });
}

export type PagefindOptions = {
  /** Site root, e.g. /library/. */
  baseUrl?: string;
  /** Directory containing the generated pagefind.js, relative to baseUrl. */
  bundlePath?: string;
};

type PagefindInstance = {
  search(query: string): Promise<{ results: Array<{
    data(): Promise<{ url: string; meta: { title?: string }; excerpt: string }>;
  }> }>;
  destroy(): Promise<void>;
};

/** Use the site's own Pagefind 1.6+ bundle. No build-time Pagefind import. */
export function createPagefindSource({ baseUrl = "/", bundlePath = "pagefind/" }: PagefindOptions = {}) {
  let pending: Promise<PagefindInstance> | undefined;
  let retries = 0;
  async function load(): Promise<PagefindInstance> {
    const site = new URL(baseUrl.replace(/\/?$/, "/"), document.baseURI);
    const directory = new URL(bundlePath.replace(/\/?$/, "/"), site);
    const url = new URL("pagefind.js", directory);
    // Browsers cache failed module imports by URL.
    if (retries) url.searchParams.set("retry", String(retries));
    const api = await import(/* @vite-ignore */ url.href);
    return api.createInstance({ basePath: directory.href, baseUrl: site.pathname });
  }

  function reset() {
    void pending?.then(engine => engine.destroy()).catch(() => {});
    pending = undefined;
    retries++;
  }

  const source: FolioSearchSource = async (query, { limit, signal }) => {
    if (!query.trim()) return { items: [] };
    const current = pending ??= load();
    try {
      const engine = await current;
      signal.throwIfAborted();
      const { results } = await engine.search(query);
      async function page(offset: number, request: AbortSignal): Promise<FolioSearchPage> {
        request.throwIfAborted();
        const end = offset + limit;
        const items = await Promise.all(results.slice(offset, end).map(async hit => {
          const { url, meta, excerpt } = await hit.data();
          return { href: url, title: meta.title || url, excerpt };
        }));
        return { items, next: end < results.length ? next => page(end, next) : undefined };
      }
      return await page(0, signal);
    } catch (error) {
      if (!signal.aborted && pending === current) reset();
      throw error;
    }
  };
  return Object.assign(source, { destroy: reset });
}
