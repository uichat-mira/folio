import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { folioNavHref, folioStaticHref, parseFolioDoc, renderFolioMarkdown } from "@uichat-mira/folio";
import {
  writeFolioStaticSite, folioAbsoluteRouteUrl, renderFolioStaticEntryList, renderFolioStaticHeader,
  renderFolioStaticArticleReader,
} from "@uichat-mira/folio/vite";

for (const base of ["/", "/library/"]) {
  test("file links and canonical use the same path at " + base, () => {
    for (const path of ["/docs/intro", "/docs/intro/", "/docs//intro///"]) {
      const suffix = "?next=/foo/&a=2#part/";
      assert.equal(folioNavHref(path + suffix), "/docs/intro" + suffix);
      assert.equal(folioStaticHref(base, path + suffix), base + "docs/intro" + suffix);
      assert.equal(folioAbsoluteRouteUrl("https://example.org/", base, path),
        "https://example.org" + base + "docs/intro");
    }
    assert.equal(folioStaticHref(base, "/"), base);
    assert.equal(folioStaticHref(base, "/x%2Fy#z"), base + "x%2Fy#z");
    assert.equal(folioStaticHref(base, "/guide.pdf?v=1#page=3"), base + "guide.pdf?v=1#page=3");
    assert.equal(folioStaticHref(base, "/image", "asset"), base + "image");
    for (const href of ["?next=/", "#part/", "../note", "https://example.org/", "//cdn.test/a", "mailto:a@b.c"]) {
      assert.equal(folioStaticHref(base, href), href);
    }
  });

  test("dotted document paths reach the same URL from a collection and list at " + base, () => {
    const doc = parseFolioDoc("docs/v1.2.md", "# Versions");
    const config = { title: "T", logo: "/logo", navigation: [
      { label: "Read", collection: "/docs" }, { label: "Version", href: "/docs/v1.2#new" },
    ] };
    const header = renderFolioStaticHeader({ base, docs: [doc], config }, { pathname: "/docs/v1.2" });
    const list = renderFolioStaticEntryList({ base, entries: [doc] });
    for (const html of [header, list]) assert.ok(html.includes('href="' + base + 'docs/v1.2"'));
    assert.ok(header.includes('href="' + base + 'docs/v1.2#new"'));
    assert.ok(header.includes('src="' + base + 'logo"'));
    assert.ok(header.includes('aria-current="page"'));
    const directory = renderFolioStaticHeader({ base, docs: [doc], config: { ...config, trailingSlash: true } });
    const directoryList = renderFolioStaticEntryList({ base, entries: [doc], trailingSlash: true });
    assert.ok(directory.includes('href="' + base + 'docs/v1.2/#new"'));
    assert.ok(directoryList.includes('href="' + base + 'docs/v1.2/"'));
  });

  test("Markdown links, images and code remain distinct at " + base, () => {
    const body = "[Read](/read?q=1#part) ![Cover](/image) [ref][1]\n\n[1]: /next\n\n`[Example](/read)`";
    const doc = parseFolioDoc("blogs/test.md", body);
    const html = renderFolioStaticArticleReader(doc, { base });
    assert.ok(html.includes('href="' + base + 'read?q=1#part"'));
    assert.ok(html.includes('href="' + base + 'next"'));
    assert.ok(html.includes('src="' + base + 'image"'));
    assert.ok(html.includes("<code>[Example](/read)</code>"));
    assert.ok(renderFolioMarkdown(body).includes('href="/read?q=1#part"'));
  });
}

function buildContext(t, base, trailingSlash) {
  const outDir = mkdtempSync(join(tmpdir(), "folio-url-"));
  t.after(() => rmSync(outDir, { recursive: true, force: true }));
  writeFileSync(join(outDir, "index.html"), '<html><head></head><body><div id="root"></div></body></html>');
  const doc = parseFolioDoc("blogs/hello.md", "---\ntitle: Hello\ndate: 2025-05-06\n---\n[Blogs](/blogs/?q=1#top)");
  return {
    base, outDir, roots: [], docs: [doc],
    config: {
      title: "Library", description: "Notes", siteUrl: "https://example.test",
      collections: [{ path: "/blogs/", title: "Blog" }],
      ...(trailingSlash === undefined ? {} : { trailingSlash }),
    },
  };
}

for (const base of ["/", "/library/"]) {
  for (const trailingSlash of [undefined, false, true]) {
    test("page files, native links and metadata agree at " + base + " trailingSlash=" + trailingSlash, t => {
      const ctx = buildContext(t, base, trailingSlash);
      writeFolioStaticSite(ctx, { feeds: [{ path: "/blogs" }] });
      const suffix = trailingSlash ? "/" : "";
      const file = trailingSlash ? "/index.html" : ".html";
      const href = base + "blogs/hello" + suffix;
      const url = ctx.config.siteUrl + href;
      const read = name => readFileSync(join(ctx.outDir, name), "utf8");
      assert.ok(read("blogs" + file).includes('href="' + href + '"'));
      const html = read("blogs/hello" + file);
      assert.ok(html.includes('href="' + base + 'blogs' + suffix + '?q=1#top"'));
      assert.ok(html.includes('rel="canonical" href="' + url + '"'));
      assert.ok(html.includes('property="og:url" content="' + url + '"'));
      assert.ok(html.includes('"url":"' + url + '"'));
      assert.ok(read("sitemap.xml").includes("<loc>" + url + "</loc>"));
      assert.ok(read("rss.xml").includes("<link>" + url + "</link>"));
      assert.ok(read("atom.xml").includes("<id>" + url + "</id>"));
      assert.ok(read("index.html").includes('rel="canonical" href="' + ctx.config.siteUrl + base + '"'));
      assert.ok(read("404.html").includes("noindex"));
      assert.ok(!existsSync(join(ctx.outDir, trailingSlash ? "blogs.html" : "blogs/index.html")));
    });
  }
}

test("file output detects reserved pages, parent collisions and traversal before writing", t => {
  for (const paths of [["/404"], ["/index"], ["/./404"], ["/a", "/a.html/b"], ["/a/.."]]) {
    const ctx = buildContext(t, "/", false);
    const routes = () => ["/ok", ...paths].map(path => ({ path, title: path, body: "", description: "" }));
    assert.throws(() => writeFolioStaticSite(ctx, { routes }), /reserved output|conflicts with parent route|escapes the output/);
    assert.ok(!existsSync(join(ctx.outDir, "ok.html")));
  }
});

test("a feed cannot overwrite a flat page", t => {
  const ctx = buildContext(t, "/", false);
  assert.throws(() => writeFolioStaticSite(ctx, { feeds: [{ path: "/blogs", rss: "blogs/hello.html" }] }),
    /blogs\/hello\.html/);
  assert.ok(!existsSync(join(ctx.outDir, "blogs.html")));
});
