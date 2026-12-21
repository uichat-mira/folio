import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { build } from "vite";
import { parseFolioDoc } from "@uichat-mira/folio";
import {
  folio, renderFolioStaticArticleReader, renderFolioStaticEntryList,
  renderFolioStaticFooter, renderFolioStaticHeader,
} from "@uichat-mira/folio/vite";

const doc = parseFolioDoc("blogs/essay.md", "---\ntitle: Evening notes\n---\n# Evening notes\n\nThe last paragraph.");
const path = "/publication/";
const config = {
  title: "Library", description: "Notes", siteUrl: "https://example.test",
  navigation: [{ label: "Read", href: path }],
};
const staticRoutes = {
  defaultImage: "brand.png",
  image: { type: "image/png", width: 420, height: 420 },
  routes(site) {
    const wrap = (pathname, html) => '<div class="folio-scope">' +
      renderFolioStaticHeader(site, { pathname }) + "<main>" + html + "</main>" +
      renderFolioStaticFooter(site) + "</div>";
    const list = renderFolioStaticEntryList({
      base: site.base, entries: [{ title: doc.title, href: path }],
    });
    const reader = renderFolioStaticArticleReader(doc, {
      as: "article", bodyAttributes: { "data-prose": "" },
      metadataHtml: "<address>Author</address>", footerHtml: "<footer>More reading</footer>",
    });
    return [
      { path: "/", title: "Library", description: "", body: wrap("/", "<h1>Archive</h1>" + list) },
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
  writeFileSync(join(outDir, "titles.json"), JSON.stringify([{ title: doc.title, href: base + "publication/" }]));
  const home = readFileSync(join(outDir, "index.html"), "utf8");
  const essay = readFileSync(join(outDir, "publication/index.html"), "utf8");
  for (const [page, image, width] of [[home, "brand.png", 420], [essay, "cover.webp", 1086]]) {
    assert.equal(page.match(/<main\b/g)?.length, 1, base + image + " main");
    assert.equal(page.match(/<h1\b/g)?.length, 1, base + image + " h1");
    assert.ok(page.includes('property="og:image" content="' + config.siteUrl + base + image + '"'), base + image);
    assert.ok(page.includes('property="og:image:width" content="' + width + '"'), base + image + " width");
    assert.ok(page.includes('href="' + base + 'publication/"'), base + " header navigation");
  }
  assert.ok(home.includes('class="folio-entry" href="' + base + 'publication/"'), base + " list navigation");
  assert.ok(essay.includes("data-prose") && essay.includes("The last paragraph."), base + " body");
  const portal = readFileSync(join(outDir, "portal/index.html"), "utf8");
  assert.ok(portal.includes('src="' + base + 'assets/'), base + " portal asset");
}
