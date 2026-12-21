import { renderFolioStaticEntryList, paginateFolioList as paginateStatic } from "@uichat-mira/folio/vite";
import { paginateFolioList as paginateReact } from "@uichat-mira/folio";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import test from "node:test";
import { FolioEntryList, FolioListPage } from "../dist/index.js";

function markup(component) {
  return renderToStaticMarkup(createElement(MemoryRouter, null, component));
}
const book = {
  id: "agent",
  href: "https://tomz.io/books/agent/",
  title: "一起学智能体",
  description: "从真实产品与工程问题出发。",
  category: "AI / AGENT",
  cover: "https://tomz.io/books/covers/agent.webp",
  date: "2026-10-20",
  meta: "13 篇 · 最近更新",
};
test("public cover list keeps outbound canonical and Folio token classes", () => {
  const html = markup(createElement(FolioListPage, {
    title: "书架", eyebrow: "BOOKS / 书架", description: "最近的出版物。",
    entries: [book], variant: "shelf",
  }));
  assert.match(html, /folio-list-page/);
  assert.match(html, /folio-entry-list--shelf folio-entry-list--covers/);
  assert.match(html, /href="https:\/\/tomz.io\/books\/agent\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /src="https:\/\/tomz.io\/books\/covers\/agent.webp"/);
  assert.match(html, /AI \/ AGENT/);
  assert.match(html, /13 篇 · 最近更新/);
  assert.match(html, /<h1>书架<\/h1>/);
  assert.equal((html.match(/<a /g) || []).length, 1, "a whole row is one link");
});
test("existing FolioDoc entries keep internal router links and editorial markup", () => {
  const doc = {
    id: "/blogs/hello", path: "/blogs/hello", sourcePath: "blogs/hello.md",
    title: "Hello", description: "Original document", type: "article", order: 1,
    date: "2026-01-01", tags: [], body: "Body", headings: [], data: {},
  };
  const html = markup(createElement(FolioEntryList, { entries: [doc], headingLevel: "h2" }));
  assert.match(html, /class="folio-entry-list"/);
  assert.match(html, /href="\/blogs\/hello"/);
  assert.match(html, /<h2 class="folio-entry-title">Hello<\/h2>/);
  assert.doesNotMatch(html, /target="_blank"/);
});
test("external tags render siblings and do not nest anchors", () => {
  const html = markup(createElement(FolioEntryList, {
    entries: [book], headingLevel: "h3",
    tagLinks: new Map([[book.href, [{ label: "内容", href: "/blogs/tag/agent" }]]]),
  }));
  assert.equal((html.match(/<a /g) || []).length, 2);
  assert.match(html, /class="folio-entry-link" href="https:\/\/tomz.io\/books\/agent\//);
  assert.match(html, /class="folio-entry-tag" href="\/blogs\/tag\/agent"/);
});
test("unsafe external href is rejected, never rendered into an anchor", () => {
  assert.throws(() => markup(createElement(FolioEntryList, {
    entries: [{ title: "Bad", href: "javascript:alert(1)" }],
  })), /unsupported href/);
});
test("an empty list may expose a readable empty state", () => {
  assert.match(markup(createElement(FolioEntryList, {
    entries: [], emptyMessage: "没有记录",
  })), /没有记录/);
});

test("mobile unnumbered shelves without covers have a single full-width text track", () => {
  const { cover, ...note } = book;
  const html = markup(createElement(FolioEntryList, {
    entries: [note], variant: "shelf", showNumbers: false,
  }));
  assert.match(html, /class="folio-entry-list folio-entry-list--shelf folio-entry-list--unnumbered"/);
  assert.doesNotMatch(html, /folio-entry-number|folio-entry-cover-slot/);
  const css = readFileSync(new URL("../dist/styles.css", import.meta.url), "utf8");
  const narrowShelf = css.split("@media (max-width: 640px)").slice(1).find((section) =>
    section.includes(".folio-entry-list--shelf .folio-entry"));
  assert.ok(narrowShelf);
  assert.match(narrowShelf,
    /\.folio-entry-list--shelf\.folio-entry-list--unnumbered \.folio-entry\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/);
});

test("opt-in list pagination uses real links, with only page two containing entry 11", async () => {
  const { paginateFolioList, FolioListPagination } = await import("../dist/index.js");
  assert.equal(typeof paginateFolioList, "function");
  const entries = Array.from({ length: 11 }, (_, i) => ({
    title: "Entry-" + (i+1), href: "/blog/post-" + (i+1),
  }));
  const hrefForPage = (page) => page === 1 ? "/fixture/blog/" : "/fixture/blog/page/" + page + "/";
  const markupAt = (items, page) => markup(createElement(FolioListPage, {
    title: "Archive", entries: items, pagination: { page, pageSize: 10, hrefForPage },
  }));
  assert.doesNotMatch(markupAt(entries.slice(0, 10), 1), /folio-list-pagination/);
  const first = markupAt(entries, 1);
  const second = markupAt(entries, 2);
  assert.match(first, /href="\/fixture\/blog\/page\/2\/" rel="next"/);
  assert.doesNotMatch(first, />Entry-11</);
  assert.match(second, /href="\/fixture\/blog\/" rel="prev"/);
  assert.match(second, />Entry-11</);
  assert.equal((second.match(/class="folio-entry"/g) || []).length, 1);
  assert.match(second, /aria-current="page"/);
  assert.equal(paginateFolioList(entries, { page: 3, pageSize: 10, hrefForPage }), null);
  const empty = paginateFolioList([], { page: 1, pageSize: 10, hrefForPage });
  assert.deepEqual(empty.entries, []);
  assert.equal(renderToStaticMarkup(createElement(FolioListPagination, { page: empty })), "");
  assert.deepEqual(paginateFolioList(entries).entries, entries);
  assert.equal(paginateFolioList(entries).pageCount, 1);
});

const essay = {
  title: "Time & Place", href: "/read?from=list&issue=2#part/",
  cover: "/cover.jpg?size=sm", coverAlt: "Artwork", date: "2026-10-21",
  titleLang: "en", group: "letters",
  meta: [{ label: "Ann", href: "/authors/ann" }, " & ", { label: "Li", href: "/authors/li#bio" }],
};
function renderAt(base, props) {
  return renderToStaticMarkup(createElement(MemoryRouter, { basename: base, initialEntries: [base] },
    createElement(FolioEntryList, props)));
}

for (const base of ["/", "/library/"]) {
  for (const variant of ["shelf", "editorial"]) {
    test("React/static parity for independent metadata links at " + base + " " + variant, () => {
      const props = {
        entries: [essay, book], variant, headingLevel: "h3", numberOffset: 8,
        tagLinks: new Map([[essay.href, [{ label: "Time", href: "/tags/time" }]]]),
      };
      const react = renderAt(base, props);
      const html = renderFolioStaticEntryList({ base, ...props });
      // Native links address directories. Router links keep logical route keys.
      const snapshot = value => value.slice(value.indexOf('<div class="folio-entry-list'))
        .replaceAll(' data-discover="true"', "").replaceAll("/>", ">").replaceAll("dateTime=", "datetime=");
      assert.equal(snapshot(html), snapshot(react)
        .replace("read?from=", "read/?from=").replace('authors/ann"', 'authors/ann/"')
        .replace("authors/li#bio", "authors/li/#bio").replace('tags/time"', 'tags/time/"'));
      assert.match(html, /<div class="folio-entry" data-group="letters">/);
      assert.match(html, /<h3 class="folio-entry-title" lang="en">/);
      assert.ok(html.includes('href="' + base + 'read/?from=list&amp;issue=2#part/"'));
      assert.ok(html.includes('href="' + base + 'authors/li/#bio"'));
      assert.equal((html.match(/class="folio-entry-meta-link"/g) ?? []).length, 2);
      assert.equal(html.includes('src="' + base + 'cover.jpg?size=sm"'), variant === "shelf");
      assert.match(html, />09<.*Time &amp; Place.*>10<.*一起学智能体/);
      assert.match(html, /13 篇 · 最近更新/);
      assert.doesNotMatch(html, /<a\b(?:(?!<\/a>)[\s\S])*<a\b/);
    });
  }
}

test("filtered lists preserve order and page offsets for per-document overrides", () => {
  const entries = [book, essay, { ...essay, href: "/three", title: "Third" }].filter(row => row.group === "letters");
  const pagination = { page: 2, pageSize: 1, hrefForPage: n => "/library/?page=" + n + "#list" };
  assert.deepEqual(paginateStatic(entries, pagination), paginateReact(entries, pagination));
  const props = {
    entries, pagination, numberOffset: 10,
    rowOptions: (row, index) => ({ group: "selected", meta: ["Row " + index, { label: "Writer", href: "#writer" }] }),
  };
  for (const html of [
    renderFolioStaticEntryList({ ...props, base: "/library/" }),
    renderToStaticMarkup(createElement(MemoryRouter, { basename: "/library/", initialEntries: ["/library/"] },
      createElement(FolioListPage, { title: "Letters", ...props }))),
  ]) {
    assert.match(html, /data-group="selected".*>12<.*Third.*Row 11/);
    assert.match(html, /href="#writer"/);
    assert.match(html, /href="\/library\/\?page=1#list" rel="prev"/);
    assert.doesNotMatch(html, /Time &amp; Place|library\/library/);
  }
  assert.equal(renderFolioStaticEntryList({ entries, pagination: { ...pagination, page: 3 } }), "");
  const empty = { entries: [], emptyMessage: "None <yet>" };
  assert.equal(renderFolioStaticEntryList(empty), renderAt("/", empty));
});

test("static entry fields are data, never raw markup", () => {
  const value = '"><script>alert(1)</script>';
  const html = renderFolioStaticEntryList({ entries: [{
    ...essay, title: value, group: value, titleLang: value, meta: [value, { label: value, href: "?q=1" }],
  }] });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&quot;&gt;&lt;script&gt;/);
  for (const href of ["javascript:alert(1)", "//bad.test", "https://user:pass@bad.test"]) {
    const props = { entries: [{ ...essay, meta: [{ label: "Writer", href }] }] };
    assert.throws(() => renderFolioStaticEntryList(props), /href/);
    assert.throws(() => renderAt("/", props), /href/);
  }
  assert.throws(() => renderFolioStaticEntryList({ entries: [essay], headingLevel: "script" }), /heading/);
});
