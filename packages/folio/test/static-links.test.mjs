import assert from "node:assert/strict";
import { test } from "node:test";
import { folioNavHref, folioStaticHref, parseFolioDoc, renderFolioMarkdown } from "@uichat-mira/folio";
import {
  folioAbsoluteRouteUrl, renderFolioStaticEntryList, renderFolioStaticHeader,
  renderFolioStaticArticleReader,
} from "@uichat-mira/folio/vite";

for (const base of ["/", "/library/"]) {
  test("directory links and canonical use the same path at " + base, () => {
    for (const path of ["/docs/intro", "/docs/intro/", "/docs//intro///"]) {
      const suffix = "?next=/foo/&a=2#part/";
      assert.equal(folioNavHref(path + suffix), "/docs/intro" + suffix);
      assert.equal(folioStaticHref(base, path + suffix), base + "docs/intro/" + suffix);
      assert.equal(folioAbsoluteRouteUrl("https://example.org/", base, path),
        "https://example.org" + base + "docs/intro/");
    }
    assert.equal(folioStaticHref(base, "/"), base);
    assert.equal(folioStaticHref(base, "/x%2Fy#z"), base + "x%2Fy/#z");
    assert.equal(folioStaticHref(base, "/guide.pdf?v=1#page=3"), base + "guide.pdf?v=1#page=3");
    assert.equal(folioStaticHref(base, "/image", "asset"), base + "image");
    for (const href of ["?next=/", "#part/", "../note", "https://example.org/", "//cdn.test/a", "mailto:a@b.c"]) {
      assert.equal(folioStaticHref(base, href), href);
    }
  });

  test("dotted document paths reach the same directory from a collection and list at " + base, () => {
    const doc = parseFolioDoc("docs/v1.2.md", "# Versions");
    const config = { title: "T", logo: "/logo", navigation: [
      { label: "Read", collection: "/docs" }, { label: "Version", href: "/docs/v1.2#new" },
    ] };
    const header = renderFolioStaticHeader({ base, docs: [doc], config }, { pathname: "/docs/v1.2/" });
    const list = renderFolioStaticEntryList({ base, entries: [doc] });
    for (const html of [header, list]) assert.ok(html.includes('href="' + base + 'docs/v1.2/"'));
    assert.ok(header.includes('href="' + base + 'docs/v1.2/#new"'));
    assert.ok(header.includes('src="' + base + 'logo"'));
    assert.ok(header.includes('aria-current="page"'));
  });

  test("Markdown links, images and code remain distinct at " + base, () => {
    const body = "[Read](/read?q=1#part) ![Cover](/image) [ref][1]\n\n[1]: /next\n\n`[Example](/read)`";
    const doc = parseFolioDoc("blogs/test.md", body);
    const html = renderFolioStaticArticleReader(doc, { base });
    assert.ok(html.includes('href="' + base + 'read/?q=1#part"'));
    assert.ok(html.includes('href="' + base + 'next/"'));
    assert.ok(html.includes('src="' + base + 'image"'));
    assert.ok(html.includes("<code>[Example](/read)</code>"));
    assert.ok(renderFolioMarkdown(body).includes('href="/read?q=1#part"'));
  });
}
