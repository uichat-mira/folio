import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { FolioHeader, FolioFooter } from "@uichat-mira/folio";
import { renderFolioStaticHeader, renderFolioStaticFooter } from "@uichat-mira/folio/vite";
import { shareFolioPage } from "@uichat-mira/folio/shell";

const config = {
  title: "A & B", description: "Library",
  navigation: [
    { label: "Read", collection: "/docs" },
    { label: "Works", href: "/works", children: [
      { label: "Gallery", href: "/works/gallery", group: "Art" },
      { label: "External", href: "https://example.org/sub/" },
    ] },
    { label: "News", href: "/news", activeMatch: ["/blog"] },
  ],
  footer: {
    brand: { logo: { src: "/light.svg", darkSrc: "/dark.svg" } },
    groups: [{ title: "Links", links: [{ label: "Home", href: "/" }] }],
    legal: { copyright: "A & B", links: [{ label: "Mail", href: "mailto:a@example.org", newTab: true }] },
  },
};
const docs = [{ type: "doc", title: "First", path: "/docs/first", order: 1 }];
const hrefs = html => [...html.matchAll(/<a\b[^>]*?href="([^"]+)"/g)].map(m => m[1]).sort();

for (const base of ["/", "/folio/"]) {
  test("explicit directory links keep trailing slashes on static hosts at " + base, () => {
    const navigation = [
      { label: "Read", href: "/publication/" },
      { label: "Index", href: "/index/", children: [
        { label: "Index", href: "/index" }, { label: "Other", href: "/other/" },
      ] },
    ];
    const header = renderFolioStaticHeader({ base, config: { ...config, navigation } },
      { pathname: "/publication" });
    const links = hrefs(header);
    for (const path of ["publication/", "other/"]) {
      assert.equal(links.filter(href => href === base + path).length, 2);
    }
    assert.equal(links.filter(href => href === base + "index/" || href === base + "index").length, 2);
    assert.equal(header.match(/aria-current="page"/g)?.length, 2);
  });

  test("React and native disclosure links agree without scripts at " + base, () => {
    const context = { config, docs, base };
    const render = element => renderToStaticMarkup(h(MemoryRouter, {
      basename: base, initialEntries: [base + "docs/first"],
    }, element));
    const react = render(h(FolioHeader, { config, docs, brand: h("em", null, "Brand") }));
    const header = renderFolioStaticHeader(context, {
      pathname: "/docs/first", brandHtml: "<em>Brand</em>", actionsHtml: "<span>Extra</span>",
    });
    assert.match(react, /folio-mobile-tool-share/);
    assert.match(react, /<em>Brand<\/em>/);
    assert.match(header, /<em>Brand<\/em>/);
    assert.match(header, /<span>Extra<\/span>/);
    assert.doesNotMatch(header, /<script|<button|inert|aria-hidden="true"[^>]*>[^<]/);
    assert.match(header, /<details class="folio-static-mobile"[^>]*>\s*<summary/);
    // React's desktop disclosure is a second link to the panel heading.
    // The static summary is a native toggle. Check destinations per viewport.
    for (const label of ["主导航", "移动端主导航"]) {
      const nav = html => html.split('aria-label="' + label + '"')[1].split("</nav>")[0];
      const expected = hrefs(nav(react)).map(href =>
        href.startsWith(base) && !href.endsWith("/") ? href + "/" : href);
      assert.deepEqual([...new Set(hrefs(nav(header)))], [...new Set(expected)]);
      assert.ok(hrefs(nav(header)).includes(base + "works/"));
    }
    assert.ok(hrefs(header).includes(base + "docs/first/"));
    assert.ok(hrefs(header).includes("https://example.org/sub/"));
    for (const html of [react, header]) {
      assert.equal((html.match(/aria-current="page"/g) ?? []).length, 2);
    }
    const footer = renderFolioStaticFooter(context);
    assert.deepEqual(hrefs(footer), hrefs(render(h(FolioFooter, { footer: config.footer, siteTitle: config.title }))));
    assert.ok(footer.includes('src="' + base + 'dark.svg"'));
    assert.match(footer, /target="_blank" rel="noopener noreferrer"/);
    assert.match(footer, /A &amp; B/);
  });
}

test("nested routes, extra active prefixes, escaped labels and legacy footers", () => {
  const nested = renderFolioStaticHeader({ config }, { pathname: "/works/gallery" });
  assert.match(nested, /summary class="folio-nav-menu__trigger active" aria-current="page"/);
  assert.match(nested, /A &amp; B/);
  assert.match(renderFolioStaticHeader({ config }, { pathname: "/blog/1" }), /aria-current="page">News/);
  assert.equal(renderFolioStaticFooter({ config: { footer: false } }), "");
  assert.match(renderFolioStaticFooter({ config: { footer: "<b>" } }), /&lt;b&gt;/);
});

test("share honors cancellation, native failure, clipboard result and legacy cleanup", async t => {
  const data = { title: "Notes", url: "https://example.org/read" };
  const old = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const oldDoc = Object.getOwnPropertyDescriptor(globalThis, "document");
  const nav = {};
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: nav });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "navigator", old);
    else delete globalThis.navigator;
    if (oldDoc) Object.defineProperty(globalThis, "document", oldDoc);
    else delete globalThis.document;
  });
  const copies = [];
  nav.clipboard = { writeText: url => copies.push(url) };
  let payload;
  nav.share = value => { payload = value; };
  assert.equal(await shareFolioPage(data), "shared");
  assert.deepEqual(payload, { ...data, text: "Notes" });
  nav.share = () => { throw new DOMException("cancel", "AbortError"); };
  assert.equal(await shareFolioPage(data), "cancelled");
  nav.share = () => { throw new Error("failed"); };
  assert.equal(await shareFolioPage(data), "failed");
  assert.deepEqual(copies, []);
  delete nav.share;
  assert.equal(await shareFolioPage(data), "copied");
  assert.deepEqual(copies, [data.url]);
  nav.clipboard.writeText = () => Promise.reject(new Error("denied"));
  assert.equal(await shareFolioPage(data), "failed");
  delete nav.clipboard;
  let removed = 0;
  let restored = 0;
  globalThis.document = {
    activeElement: { focus() { restored++; } },
    body: { append() {} }, execCommand: () => false,
    createElement: () => ({ style: {}, select() {}, remove() { removed++; } }),
  };
  assert.equal(await shareFolioPage(data), "failed");
  globalThis.document.execCommand = () => true;
  assert.equal(await shareFolioPage(data), "copied");
  assert.equal(removed, 2);
  assert.equal(restored, 2);
});
