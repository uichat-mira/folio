import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function verifyScopedConsumer({ consumerDir, viteCli, full, log }) {
  const cwd = join(consumerDir, "reader-app");
  mkdirSync(cwd);
  writeFileSync(join(cwd, "index.html"), '<script type="module" src="/main.js"></script>');
  writeFileSync(join(cwd, "main.js"), [
    'import "@uichat-mira/folio/styles/tokens.css";',
    'import "@uichat-mira/folio/styles/reader.css";',
  ].join("\n"));
  const build = spawnSync(process.execPath, [viteCli, "build"], { cwd, encoding: "utf8", timeout: 120000 });
  assert.equal(build.status, 0, build.stderr || String(build.error));
  const assets = join(cwd, "dist", "assets");
  const files = readdirSync(assets).filter((file) => file.endsWith(".css"));
  const html = readFileSync(join(cwd, "dist", "index.html"), "utf8");
  const reader = files.map((file) => {
    assert.ok(html.includes(file), "unlinked CSS asset " + file);
    return readFileSync(join(assets, file), "utf8");
  }).join("\n");
  assert.match(reader, /--folio-ink:/);
  assert.match(reader, /\.folio-docs-shell\s*\{/);
  assert.doesNotMatch(reader, /:root|\.folio-(portal|header|home|search|footer|entry-list|hero)|\bbody\s*\{/);
  assert.ok(Buffer.byteLength(reader) < Buffer.byteLength(full));
  log("[css] full " + Buffer.byteLength(full) + " B vs tokens + reader " +
    Buffer.byteLength(reader) + " B (" + files.join(", ") + ")");

  const chrome = process.env.FOLIO_CHROME_BIN;
  if (!chrome) {
    log("[css] computed styles skipped (set FOLIO_CHROME_BIN)");
    return;
  }
  const probe = join(cwd, "probe.html");
  const template = readFileSync(new URL("../fixtures/reader-probe.html", import.meta.url), "utf8");
  writeFileSync(probe, template.replace("/* assets */", () => "const css = " + JSON.stringify({ full, reader })));
  const result = spawnSync(chrome, [
    "--headless", "--no-first-run", "--user-data-dir=" + join(cwd, "profile"),
    "--dump-dom", pathToFileURL(probe).href,
  ], { encoding: "utf8", timeout: 60000 });
  assert.equal(result.status, 0, result.stderr || String(result.error));
  const status = result.stdout.match(/<output>(.*?)<\/output>/s)?.[1];
  assert.equal(status, "PASS", "computed styles: " + status);
  log("[css] Chrome passed 3 presets × light/dark, brand override and host isolation");
}
