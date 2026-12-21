import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FolioToc,
  FolioArticleReader,
  buildFolioOutlineTree,
  extractHeadings,
} from "../dist/index.js";
import { writeFolioStaticSite, renderFolioStaticArticleReader } from "../dist/vite.js";

const headings = [
  {depth:2,text:"开篇",id:"intro"},
  {depth:3,text:"细节与回答",id:"details"},
  {depth:4,text:"继续向下",id:"deeper"},
];
const doc = (path, type, h=extractHeadings("## 开篇\n\n### 细节与回答\n\n#### 继续向下")) => ({
  id:path,path,sourcePath:path.slice(1)+".md",title:"一篇长文",description:"文章说明",
  type,group:"博客",order:1,date:"2026-11-01",tags:[],body:
    "## 开篇\n\n第一段。\n\n### 细节与回答\n\n第二段。\n\n#### 继续向下\n\n第三段。",
  headings:h,data:{},
});

test("outline tree nests headings by level and keeps skipped levels attached", () => {
  const tree = buildFolioOutlineTree([
    {depth:2,text:"开篇",id:"intro"},
    {depth:3,text:"细节",id:"details"},
    {depth:4,text:"更细",id:"deeper"},
    {depth:2,text:"下一章",id:"next"},
    {depth:5,text:"忽略",id:"ignored"},
  ]);
  assert.equal(tree.length,2);
  assert.equal(tree[0].id,"intro");
  assert.equal(tree[0].children[0].id,"details");
  assert.equal(tree[0].children[0].children[0].id,"deeper");
  assert.equal(tree[1].id,"next");
  assert.equal(tree[1].children.length,0);

  const skipped = buildFolioOutlineTree([
    {depth:2,text:"章",id:"chapter"},
    {depth:4,text:"跳级",id:"jump"},
  ]);
  assert.equal(skipped[0].children[0].id,"jump");
});

test("public FolioToc renders a nested outline with accessible anchor links", () => {
  const html = renderToStaticMarkup(
    React.createElement(FolioToc,{headings}),
  );
  assert.match(html,/class="folio-toc" aria-label="本页目录"/);
  assert.match(html,/class="folio-toc__content"/);
  assert.match(html,/class="folio-toc__list"/);
  assert.match(html,/class="folio-toc__list folio-toc__list--nested"/);
  assert.match(html,/href="#intro"/);
  assert.match(html,/href="#details"/);
  assert.match(html,/href="#deeper"/);
  assert.match(html,/title="细节与回答"/);
  assert.match(html,/folio-toc-depth-3/);
  const custom = renderToStaticMarkup(
    React.createElement(FolioToc,{headings,title:"大纲"}),
  );
  assert.match(custom,/aria-label="大纲"/);
  assert.match(custom,/<h2>大纲<\/h2>/);
  assert.equal(renderToStaticMarkup(React.createElement(FolioToc,{headings:[]})),"");
});

test("article static TOC and mobile native disclosure use exact markdown headings", () => {
  const outDir=mkdtempSync(resolve(tmpdir(),"folio-toc-"));
  const config={title:"Test site",description:"",siteUrl:"https://example.test"};
  try {
    writeFileSync(resolve(outDir,"index.html"),"<!doctype html><html><head></head><body><div id=\"root\"></div></body></html>");
    writeFolioStaticSite({outDir,config,base:"/moyu/",docs:[
      doc("/blogs/long","article"),
      doc("/blogs/short","article",[]),
      doc("/docs/guide","doc"),
    ],roots:[]});
    const long=readFileSync(resolve(outDir,"blogs/long/index.html"),"utf8");
    const short=readFileSync(resolve(outDir,"blogs/short/index.html"),"utf8");
    const guide=readFileSync(resolve(outDir,"docs/guide/index.html"),"utf8");
    assert.match(long,/class="folio-article-layout"/);
    assert.match(long,/<details class="folio-article-mobile-toc"><summary>本页目录<\/summary>/);
    assert.equal((long.match(/aria-label="本页目录"/g)||[]).length,2);
    for(const id of doc("/blogs/long","article").headings.map(h=>h.id)) {
      assert.equal((long.match(new RegExp('href="#'+id+'"',"g"))||[]).length>=2,true);
      assert.match(long,new RegExp('id="'+id+'"'),"each TOC link must have a real target");
    }
    assert.doesNotMatch(short,/folio-article-layout/);
    assert.doesNotMatch(short,/folio-article-mobile-toc/);
    assert.match(guide,/class="folio-docs-shell"/);
    assert.match(guide,/class="folio-toc__content"/);
    assert.match(guide,/class="folio-toc__list folio-toc__list--nested"/);
    assert.equal((guide.match(/aria-label="本页目录"/g)||[]).length>=1,true);
    assert.doesNotMatch(guide,/folio-article-layout/);
    assert.match(long,/href="https:\/\/example.test\/moyu\/blogs\/long\/"/);
  } finally {
    rmSync(outDir,{recursive:true,force:true});
  }
});

test("public article reader preserves site metadata and footer separately in both renderers", () => {
  const article = { ...doc("/blogs/long", "article"), data: { author: "Default Writer" } };
  const h = React.createElement;
  const options = {
    beforeTitle: h("span", { className: "fixture-tag" }, "Tag"),
    metadata: h("span", { className: "fixture-authors" }, "Tomz & Mira"),
    footer: h("footer", {}, "Site authors and pagination"),
    mobileTocTitle: "手机大纲",
    desktopTocTitle: "桌面大纲",
  };
  const react = renderToStaticMarkup(h(FolioArticleReader, { doc: article, ...options }));
  const staticHtml = renderFolioStaticArticleReader(article, {
    beforeTitleHtml: '<span class="fixture-tag">Tag</span>',
    metadataHtml: '<span class="fixture-authors">Tomz &amp; Mira</span>',
    footerHtml: '<footer>Site authors and pagination</footer>',
    mobileTocTitle: "手机大纲",
    desktopTocTitle: "桌面大纲",
  });
  for (const html of [react, staticHtml]) {
    assert.match(html, /aria-label="手机大纲"/);
    assert.match(html, /aria-label="桌面大纲"/);
    assert.match(html, /<summary>本页目录<\/summary>/);
    assert.match(html, /fixture-tag.*<h1>一篇长文<\/h1>.*fixture-authors.*Tomz &amp; Mira/);
    assert.match(html, /<footer>Site authors and pagination<\/footer>/);
    assert.doesNotMatch(html, /Default Writer/);
    for (const heading of article.headings) {
      assert.ok(html.includes('href="#' + heading.id + '"'));
      assert.ok(html.includes('id="' + heading.id + '"'));
    }
  }
  const short = { ...article, headings: [], body: "No heading here." };
  for (const html of [
    renderToStaticMarkup(h(FolioArticleReader, { doc: short }, h("p", {}, "替代正文"))),
    renderFolioStaticArticleReader(short, { markdownHtml: "<p>替代正文</p>" }),
  ]) {
    assert.match(html, /<main class="folio-doc-page">/);
    assert.doesNotMatch(html, /folio-article-layout|folio-article-mobile-toc|No heading here/);
    assert.match(html, /Default Writer/);
    assert.match(html, /替代正文/);
  }
});

test("static and React readers share one article landmark and a body-only marker", () => {
  const article = { ...doc("/notes/one", "article"), body: "# Duplicate title\n\n## 开篇\n\nFirst paragraph." };
  article.headings = extractHeadings(article.body);
  const options = {
    as: "article", mobileTocSummary: "Read <&>",
    bodyAttributes: { id: "prose", "data-article-body": "", "aria-label": 'A "quote" & B' },
  };
  const h = React.createElement;
  for (const html of [
    renderFolioStaticArticleReader(article, {
      ...options, beforeTitleHtml: "<b>Issue</b>", metadataHtml: "<span>Writer</span>", footerHtml: "<footer>Further reading</footer>",
    }),
    renderToStaticMarkup(h(FolioArticleReader, {
      doc: article, ...options, beforeTitle: h("b", null, "Issue"), metadata: h("span", null, "Writer"),
      footer: h("footer", null, "Further reading"),
    })),
  ]) {
    assert.doesNotMatch(html, /<main\b|Duplicate title/);
    assert.equal(html.match(/<article\b/g)?.length, 1);
    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.match(html, /<summary>Read &lt;&amp;&gt;<\/summary>/);
    assert.match(html, /<b>Issue<\/b><h1>一篇长文<\/h1>.*<span>Writer<\/span>/);
    const [, attrs, body] = html.match(/<div ([^>]*data-article-body=""[^>]*)>([\s\S]*?)<\/div>/);
    assert.match(attrs, /class="folio-markdown"/);
    assert.match(attrs, /id="prose"/);
    assert.match(attrs, /aria-label="A &quot;quote&quot; &amp; B"/);
    assert.ok(body.includes("First paragraph."));
    assert.doesNotMatch(body, /Writer|Issue|Further reading|folio-toc/);
    assert.match(html, /<footer>Further reading<\/footer>/);
  }
});

test("embedded readers can suppress the outline and mark a prepared body", () => {
  const article = doc("/notes/one", "article");
  const opts = { as: "div", bodyAs: "section", bodyAttributes: { "data-body": "yes" }, toc: false };
  const h = React.createElement;
  for (const html of [
    renderFolioStaticArticleReader(article, { ...opts, markdownHtml: '<p id="legacy">Prepared</p>' }),
    renderToStaticMarkup(h(FolioArticleReader, { ...opts, doc: article }, h("p", { id: "legacy" }, "Prepared"))),
  ]) {
    assert.match(html, /^<div class="folio-doc-page">/);
    assert.doesNotMatch(html, /<main|<details|folio-article-layout|folio-toc|第一段/);
    assert.match(html, /<section class="folio-markdown" data-body="yes"><p id="legacy">Prepared<\/p><\/section>/);
  }
  const plain = { ...article, body: "Plain", headings: [], description: "", date: undefined };
  assert.equal(renderFolioStaticArticleReader(plain, { metadataHtml: "" }),
    '<main class="folio-doc-page"><h1>一篇长文</h1><article class="folio-markdown"><p>Plain</p>\n</article></main>');
  const custom = renderToStaticMarkup(h(FolioArticleReader, { doc: plain }, h("p", null, "Legacy")));
  assert.doesNotMatch(custom, /folio-markdown/);
});

test("reader element names and attributes cannot introduce arbitrary HTML", () => {
  const article = doc("/notes/one", "article");
  for (const options of [
    { as: "div onclick=x" }, { bodyAs: "script" }, { bodyAttributes: { onclick: "x" } },
    { bodyAttributes: { 'data-x" autofocus': "x" } }, { bodyAttributes: { class: "other" } },
  ]) {
    assert.throws(() => renderFolioStaticArticleReader(article, options), /Invalid reader/);
    assert.throws(() => renderToStaticMarkup(React.createElement(FolioArticleReader, { doc: article, ...options })), /Invalid reader/);
  }
});
