import { renderFolioStaticEntryList } from "@uichat-mira/folio/vite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const css = ["tokens", "list"].map(name =>
  readFileSync(new URL(import.meta.resolve("@uichat-mira/folio/styles/" + name + ".css")), "utf8")
).join("\n");
const entries = [
  { title: "First", href: "/first", group: "letters" },
  { title: "Excluded", href: "/other", group: "other" },
  {
    title: "An essay & reply", href: "/essay?src=home&issue=2#intro", titleLang: "en", group: "letters",
    meta: [{ label: "First author", href: "/authors/one" }, " · ", { label: "Second author", href: "/authors/two#bio" }],
  },
].filter(item => item.group === "letters");

for (const base of ["/", "/library/"]) {
  const out = "dist-list" + base;
  const list = renderFolioStaticEntryList({
    base, entries, headingLevel: "h3",
    pagination: { page: 2, pageSize: 1, hrefForPage: n => base + "?page=" + n },
  });
  const links = [...list.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(links, ["essay/?src=home&amp;issue=2#intro", "authors/one/", "authors/two/#bio", "?page=1", "?page=2"].map(path => base + path));
  assert.match(list, /data-group="letters".*>02<.*<h3 class="folio-entry-title" lang="en">.*An essay &amp; reply/);
  assert.doesNotMatch(list, /Excluded|<script|<a\b(?:(?!<\/a>)[\s\S])*<a\b/);
  mkdirSync(out, { recursive: true });
  writeFileSync(out + "list.html", '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    css + '</style><main class="folio-scope">' + list + '</main>');
}
console.log("[list] script-free filtered page 2 with independent author links verified at / and /library/");
