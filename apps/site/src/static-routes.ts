import { folioNavHref } from "@uichat-mira/folio";
import type { FolioStaticBuildContext } from "@uichat-mira/folio/vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { HomePage } from "./HomePage";

// Only the portal home needs site-owned markup. All other content uses
// the same built-in document, reader and archive renderers as consumers.
export function buildFolioSiteHome({ base, config, docs }: FolioStaticBuildContext) {
  const basename = base === "/" ? undefined : folioNavHref(base);
  return {
    body: renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { basename, initialEntries: [base] },
        createElement(HomePage, { docs, trailingSlash: config.trailingSlash }),
      ),
    ),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "SoftwareSourceCode",
      name: config.title,
      description: config.description,
      codeRepository: config.github,
      programmingLanguage: ["TypeScript", "React"],
      runtimePlatform: "Vite",
    },
  };
}
