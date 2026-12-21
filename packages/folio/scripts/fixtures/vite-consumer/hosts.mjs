import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { build, preview } from "vite";
import { parseFolioDoc } from "@uichat-mira/folio";
import {
  folio, folioStaticHref, renderFolioStaticArticleReader, renderFolioStaticEntryList,
  renderFolioStaticFooter, renderFolioStaticHeader,
} from "@uichat-mira/folio/vite";

const doc = parseFolioDoc("docs/publication.md", "---\ntitle: Evening notes\n---\n# Evening notes\n\nThe last paragraph.");
const path = "/docs/publication";
assert.equal(doc.path, path);
const config = {
  title: "Library", description: "Notes", siteUrl: "https://example.test",
  navigation: [{ label: "Read", collection: "/docs" }, { label: "Explicit", href: path }],
  footer: { groups: [{ title: "More", links: [{ label: "Story", href: path }] }] },
};
const staticRoutes = {
  defaultImage: "brand.png",
  image: { type: "image/png", width: 420, height: 420 },
  routes(site) {
    const wrap = (pathname, html) => '<div class="folio-scope">' +
      renderFolioStaticHeader({ ...site, docs: [doc] }, { pathname }) + "<main>" + html + "</main>" +
      renderFolioStaticFooter(site) + "</div>";
    const list = renderFolioStaticEntryList({
      base: site.base, entries: [doc],
    });
    const reader = renderFolioStaticArticleReader(doc, {
      as: "article", bodyAttributes: { "data-prose": "" },
      metadataHtml: "<address>Author</address>", footerHtml: "<footer>More reading</footer>",
    });
    return [
      { path: "/", title: "Library", description: "", body: wrap("/", "<h1>Archive</h1>" + list) },
      { path: "/docs", title: "Docs", description: "", body: wrap("/docs", "<h1>All publications</h1>") },
      { path, title: doc.title, description: "", body: wrap(path, reader),
        image: "cover.webp", imageMetadata: { type: "image/webp", width: 1086, height: 1448 } },
    ];
  },
};

// Separate production builds share only the HTTP origin for the browser checks.
// Keep their entry graphs separate so size measurements exclude the test driver.
rmSync("dist-hosts", { recursive: true, force: true });
for (const base of ["/", "/library/"]) {
  const outDir = resolve("dist-hosts" + base);
  for (const kind of ["static", "portal"]) {
    const library = kind === "static";
    const result = await build({
      root: "hosts", base, configFile: false, logLevel: "error",
      esbuild: { jsx: "automatic" },
      plugins: library ? [folio({ config, contentDir: "hosts", staticRoutes })] : [],
      build: {
        outDir, emptyOutDir: false,
        rollupOptions: { input: resolve(library ? "hosts/index.html" : "hosts/portal/index.html") },
      },
    });
    const chunks = result.output.filter(file => file.type === "chunk");
    const css = result.output.filter(file => file.fileName.endsWith(".css"));
    const ids = chunks.flatMap(chunk => Object.keys(chunk.modules).map(id => id.replaceAll("\\", "/")));
    assert.ok(ids.some(id => id.includes("/node_modules/@uichat-mira/folio/dist/")), kind + " tarball");
    if (library) {
      assert.ok(!ids.some(id => /\/node_modules\/(react|react-dom|react-router[^/]*)\//.test(id)), "React in static client");
    }
    const styles = css.map(file => file.source).join("");
    assert.ok(styles.includes(".folio-entry") && styles.includes(".folio-markdown"), kind + " reader/list CSS");
    assert.equal(styles.includes(".folio-scope"), library, kind + " CSS scope");
    const entry = chunks.find(chunk => chunk.isEntry);
    const bytes = files => files.reduce((n, file) => n + Buffer.byteLength(file.code ?? file.source), 0);
    console.log("[hosts] " + kind + " " + base + " CSS=" + bytes(css) +
      " JS-entry=" + bytes([entry]) + " JS-all=" + bytes(chunks) + " bytes");
  }
  writeFileSync(join(outDir, "titles.json"), JSON.stringify([{ title: doc.title, href: folioStaticHref(base, path) }]));
  const home = readFileSync(join(outDir, "index.html"), "utf8");
  const essay = readFileSync(join(outDir, "docs/publication.html"), "utf8");
  for (const [page, image, width] of [[home, "brand.png", 420], [essay, "cover.webp", 1086]]) {
    assert.equal(page.match(/<main\b/g)?.length, 1, base + image + " main");
    assert.equal(page.match(/<h1\b/g)?.length, 1, base + image + " h1");
    assert.ok(page.includes('property="og:image" content="' + config.siteUrl + base + image + '"'), base + image);
    assert.ok(page.includes('property="og:image:width" content="' + width + '"'), base + image + " width");
    assert.ok(page.includes('href="' + base + 'docs/publication"'), base + " header navigation");
  }
  assert.ok(home.includes('class="folio-entry" href="' + base + 'docs/publication"'), base + " list navigation");
  assert.ok(essay.includes("data-prose") && essay.includes("The last paragraph."), base + " body");
  const portal = readFileSync(join(outDir, "portal/index.html"), "utf8");
  assert.ok(portal.includes('src="' + base + 'assets/'), base + " portal asset");
}

// A SPA fallback can return 200 with the home document. Verify the contents
// of the actual destinations, without relying on redirects or JavaScript.
for (const appType of ["spa", "mpa"]) {
  const server = await preview({
    configFile: false, appType, logLevel: "error", build: { outDir: "dist-hosts" },
    preview: { host: "127.0.0.1", port: 0 },
  });
  try {
    const origin = server.resolvedUrls.local[0];
    for (const base of ["/", "/library/"]) {
      const home = await (await fetch(new URL(base, origin))).text();
      const parent = await fetch(new URL(base + "docs", origin), { redirect: "manual" });
      assert.equal(parent.status, 200);
      assert.ok((await parent.text()).includes("<h1>All publications</h1>"));
      const links = [...home.matchAll(/<a\b[^>]*href="([^"]+)"/g)]
        .map(match => match[1]).filter(href => href !== base);
      // Collection and explicit links on desktop and mobile, list and footer.
      assert.deepEqual(links, Array(6).fill(base + "docs/publication"));
      for (const href of new Set(links)) {
        const response = await fetch(new URL(href, origin), { redirect: "manual" });
        assert.equal(response.status, 200, appType + " " + href);
        const html = await response.text();
        assert.ok(html.includes("The last paragraph."));
        assert.ok(html.includes('rel="canonical" href="' + config.siteUrl + href + '"'));
      }
      console.log("[hosts] " + appType + " " + base + " direct HTML and canonical verified");
    }
  } finally {
    await server.close();
  }
}
