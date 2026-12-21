/** Only markers belong on the body. Folio owns its class and rendered HTML. */
export type FolioReaderAttributes = Partial<Record<"id" | `data-${string}` | `aria-${string}`, string>>;

export type FolioReaderBodyOptions = {
  bodyAs?: "article" | "section" | "div";
  bodyAttributes?: FolioReaderAttributes;
};

export type FolioReaderOptions = FolioReaderBodyOptions & {
  /** Choose a non-main element inside an existing main landmark. */
  as?: "main" | "article" | "section" | "div";
  toc?: boolean;
  mobileTocSummary?: string;
  mobileTocTitle?: string;
  desktopTocTitle?: string;
};

export function readerBody({ bodyAs = "article", bodyAttributes = {} }: FolioReaderBodyOptions) {
  if (!["article", "section", "div"].includes(bodyAs)) throw new Error("Invalid reader body element");
  const attributes: Record<string, string> = {};
  for (const [key, value] of Object.entries(bodyAttributes)) {
    if (value === undefined) continue;
    if (!/^(?:id|(?:data|aria)-[a-z0-9_.:-]+)$/.test(key) || typeof value !== "string") {
      throw new Error("Invalid reader body attribute: " + key);
    }
    attributes[key] = value;
  }
  return { bodyAs, attributes };
}

export function articleLayout(options: FolioReaderOptions, headingCount: number) {
  const { as = "main", mobileTocSummary = "本页目录" } = options;
  if (!["main", "article", "section", "div"].includes(as)) throw new Error("Invalid reader root element");
  const hasOutline = options.toc !== false && headingCount > 0;
  const bodyAs = options.bodyAs ?? (as === "article" ? "div" : undefined);
  return { as, bodyAs, hasOutline, mobileTocSummary };
}
