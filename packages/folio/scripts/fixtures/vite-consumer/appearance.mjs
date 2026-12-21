import { build, preview } from "vite";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

// Pagefind uses a worker whose clock does not advance with Chrome's virtual time.
let report;
const result = new Promise(resolve => { report = resolve; });
const fragments = new Map();
const config = {
  plugins: [{
    name: "browser-results",
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url.split("?")[0];
        if (path === "/__result") {
          res.end();
          report(decodeURIComponent(req.url.split("?")[1]));
          return;
        }
        const base = path.split("pagefind/")[0];
        if (path.includes("/pagefind/fragment/")) fragments.set(base, (fragments.get(base) ?? 0) + 1);
        if (path.endsWith("/__count")) {
          res.end(String(fragments.get(path.slice(0, -"__count".length)) ?? 0));
          return;
        }
        if (path.includes("/absent/") && !req.url.includes("?retry=") && path.endsWith("/pagefind.js")) {
          res.writeHead(404).end();
          return;
        }
        req.url = req.url.replace("/absent/", "/pagefind/");
        next();
      });
    },
  }],
  configFile: false, logLevel: "error",
  esbuild: { jsx: "automatic" },
  build: { outDir: "dist-appearance", rollupOptions: { input: "appearance.html" } },
};
await build(config);
// Serve both independently built pages in one browser, with separate DOMs.
cpSync("dist-search", "dist-appearance", { recursive: true });
cpSync("dist-hosts", "dist-appearance", { recursive: true });
cpSync("dist-list", "dist-appearance", { recursive: true });
cpSync("dist-reader", "dist-appearance", { recursive: true });
cpSync("dist-shell", "dist-appearance/shell", { recursive: true });
const server = await preview({ ...config, preview: { host: "127.0.0.1", port: 0 } });
const profile = mkdtempSync(join(tmpdir(), "folio-appearance-"));
const browser = spawn(process.env.FOLIO_CHROME_BIN, [
  "--headless", "--no-first-run", "--user-data-dir=" + profile,
  server.resolvedUrls.local[0] + "appearance.html",
], { stdio: "ignore" });
let timer;
const failure = new Promise((_, reject) => {
  timer = setTimeout(() => reject(Error("Browser timed out")), 90000);
  browser.once("error", reject);
  browser.once("exit", code => reject(Error("Browser exited: " + code)));
});
try {
  assert.equal(await Promise.race([result, failure]), "PASS");
} finally {
  clearTimeout(timer);
  if (browser.kill()) await once(browser, "close");
  await server.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
