import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseFolioDoc } from "@uichat-mira/folio";
import { renderFolioStaticArticleReader, renderFolioStaticPageNav } from "@uichat-mira/folio/vite";

const css = ["tokens", "markdown", "reader"].map(name =>
  readFileSync(new URL(import.meta.resolve("@uichat-mira/folio/styles/" + name + ".css")), "utf8")
).join("\n");
const doc = parseFolioDoc("blogs/essay.md", [
  "# A single title", "", '<h2 id="old-section">History</h2>', "", "First paragraph.",
  "", "## Notes", "", "Second paragraph.", "", "## Notes", "", "Third paragraph.",
].join("\n"));

for (const base of ["/", "/library/"]) {
  const outDir = "dist-reader" + base;
  const context = { base, outDir, config: { title: "Library", description: "" }, docs: [doc], roots: [] };
  const pages = renderFolioStaticPageNav(context, doc, {
    pageNeighbors: { previous: { path: "/before", title: "Previous" }, next: { path: "/after", title: "Next" } },
  });
  const article = renderFolioStaticArticleReader(doc, {
    as: "article", bodyAttributes: { id: "prose", "data-article-body": "", "aria-label": 'Text & "notes"' },
    beforeTitleHtml: "<span>Issue 15</span>", metadataHtml: "<address>Guest author</address>",
    mobileTocSummary: "On this page", footerHtml: "<footer>Recommended" + pages + "</footer>",
  });
  const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<style>" + css + '</style><a href="#prose">Skip</a><main id="main" class="folio-scope">' + article + "</main>";
  assert.equal(html.match(/<main\b/g)?.length, 1);
  assert.equal(html.match(/<h1\b/g)?.length, 1);
  assert.doesNotMatch(html, /<script\b/);
  for (const id of ["prose", ...doc.headings.map(h => h.id)]) {
    assert.ok(html.includes('href="#' + id + '"'));
    assert.equal(html.split('id="' + id + '"').length, 2);
  }
  assert.ok(html.includes('id="old-section"'));
  for (const name of ["before", "after"]) assert.ok(html.includes('href="' + base + name + '/"'));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outDir + "essay.html", html);
}
console.log("[reader] script-free embedded pages passed at / and /library/");
