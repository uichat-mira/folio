import { build } from "vite";
import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync, writeFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";

const bin = process.env.FOLIO_PAGEFIND_BIN;
const result = await build({
  configFile: false, logLevel: "error",
  define: { __INDEX__: JSON.stringify(!!bin) },
  build: { outDir: "dist-search", rollupOptions: { input: "search.html" } },
});
for (const chunk of result.output) {
  if (chunk.type !== "chunk") continue;
  for (const id of Object.keys(chunk.modules)) {
    const dep = id.replaceAll("\\", "/").split("/node_modules/");
    if (dep.length > 1) assert.match(dep.at(-1), /^@uichat-mira\/folio\//);
  }
}
assert.ok(!existsSync("dist-search/pagefind"));
for (const base of ["/", "/library/"]) {
  const dir = "dist-search" + base;
  mkdirSync(dir, { recursive: true });
  if (base !== "/") copyFileSync("dist-search/search.html", dir + "search.html");
  if (!bin) continue;
  for (const name of ["one", "two"]) {
    writeFileSync(dir + name + ".html", '<html lang="zh-CN"><head><title>' + name +
      '</title></head><body><main data-pagefind-body>古树与星辰 ' + name +
      '<aside data-pagefind-ignore>排除词</aside></main></body></html>');
  }
  execFileSync(bin, ["--site", dir]);
  assert.ok(existsSync(dir + "pagefind/pagefind.js"));
}
console.log("[search] isolated static build, no React or Pagefind dependency", bin ? execFileSync(bin, ["--version"], { encoding: "utf8" }).trim() : "without index");
