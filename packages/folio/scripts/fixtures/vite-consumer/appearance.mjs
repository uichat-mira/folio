import { build, preview } from "vite";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const config = {
  configFile: false, logLevel: "error",
  esbuild: { jsx: "automatic" },
  build: { outDir: "dist-appearance", rollupOptions: { input: "appearance.html" } },
};
await build(config);
// Serve both independently built pages in one browser, with separate DOMs.
cpSync("dist-list", "dist-appearance", { recursive: true });
cpSync("dist-reader", "dist-appearance", { recursive: true });
cpSync("dist-shell", "dist-appearance/shell", { recursive: true });
const server = await preview({ ...config, preview: { host: "127.0.0.1", port: 0 } });
const profile = mkdtempSync(join(tmpdir(), "folio-appearance-"));
try {
  const { stdout } = await promisify(execFile)(process.env.FOLIO_CHROME_BIN, [
    "--headless", "--no-first-run", "--user-data-dir=" + profile, "--virtual-time-budget=30000",
    "--dump-dom", server.resolvedUrls.local[0] + "appearance.html",
  ], { timeout: 90000, maxBuffer: 4000000 });
  const result = stdout.match(/<output>(.*?)<\/output>/s)?.[1];
  assert.equal(result, "PASS");
} finally {
  await server.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
