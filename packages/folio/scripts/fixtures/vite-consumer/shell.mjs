import { build } from "vite";
import { renderFolioStaticHeader, renderFolioStaticFooter } from "@uichat-mira/folio/vite";
import assert from "node:assert/strict";

const site = {
  config: {
    title: "Library", description: "Field notes",
    navigation: [{ label: "Notes", href: "/notes", children: [{ label: "One", href: "/notes/one" }] }],
    footer: { groups: [{ title: "Links", links: [{ label: "Home", href: "/" }] }] },
  },
  base: "/folio/",
};
const result = await build({
  base: "./", configFile: false, logLevel: "error",
  plugins: [{
    name: "folio-static-shell-fixture",
    transformIndexHtml(html) {
      return html.replace("<!--header-->", renderFolioStaticHeader(site, { pathname: "/notes/one" }))
        .replace("<!--footer-->", renderFolioStaticFooter(site));
    },
  }],
  build: { outDir: "dist-shell", rollupOptions: { input: "shell.html" } },
});
const chunks = result.output.filter(file => file.type === "chunk");
const modules = chunks.flatMap(chunk => Object.keys(chunk.modules).map(id => id.replaceAll("\\", "/")));
assert.ok(modules.some(id => id.endsWith("/folio/dist/ui/shell.js")));
const packages = modules.filter(id => id.includes("/node_modules/")).map(id => id.split("/node_modules/").pop());
assert.ok(packages.every(path => path.startsWith("@uichat-mira/folio/")), packages.join(", "));
console.log("[shell] " + chunks.reduce((n, c) => n + Buffer.byteLength(c.code), 0) + " B JS, including test driver. " + packages.join(", "));
