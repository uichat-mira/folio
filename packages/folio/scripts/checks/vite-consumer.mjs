// T3 runtime check: build a minimal Vite + React application that only consumes
// the installed tarball. It imports the public plugin entry, imports the
// virtual content module, and must carry one known Markdown document into the
// client bundle. It also imports the public `@uichat-mira/folio/styles.css`
// entry, so the built CSS asset is the installed package's aggregated
// stylesheet (FOL-020): the asset must exist, be linked from index.html, and
// still contain the representative React/shared/static class rules.
//
// Failures are staged so a red run says where it broke:
//   [plugin]         the Vite config could not import @uichat-mira/folio/vite
//   [virtual-module] "virtual:folio/content" could not be resolved
//   [build]          Vite failed for another reason, or produced no assets
//   [content]        the build succeeded but the Markdown did not reach the bundle
//   [css]            the build produced no stylesheet asset, or the asset lost
//                    the default component rules
import assert from "node:assert/strict";
import { verifyScopedConsumer } from "./scoped-consumer.mjs";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  cpSync,
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import {
  CONSUMER_CSS_SELECTORS,
  CONSUMER_CSS_TOKENS,
} from "../../styles/contract.mjs";
import { selectorIndex } from "../verify-styles.mjs";

const MARKER_PLACEHOLDER = "{{FOLIO_CONSUMER_MARKER}}";
const KNOWN_TITLE = "Consumer discovery fixture";

function classifyBuildFailure(result) {
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  if (/failed to resolve import ["']virtual:folio\/content["']/i.test(output)) {
    return "virtual-module";
  }
  if (
    /failed to resolve import ["']@uichat-mira\/folio\/vite["']/i.test(output) ||
    /failed to load .*vite\.config/i.test(output) ||
    /cannot find package ["']@uichat-mira\/folio/i.test(output)
  ) {
    return "plugin";
  }
  return "build";
}

function buildFailure(result) {
  const stage = classifyBuildFailure(result);
  return new Error(
    `[${stage}] FAIL vite build exited with code ${result.status}\n` +
      `--- stdout ---\n${(result.stdout ?? "").trim()}\n` +
      `--- stderr ---\n${(result.stderr ?? "").trim()}`,
  );
}

function bundleFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return bundleFiles(path);
    return /\.(m?js)$/.test(entry.name) ? [path] : [];
  });
}

function cssFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith(".css") ? [path] : [];
  });
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readBundle(directory) {
  const files = bundleFiles(directory);
  return {
    files,
    text: files.map((file) => readFileSync(file, "utf8")).join("\n"),
  };
}

export function verifyViteConsumer({ consumerDir, fixtureDir, typescriptCli, log }) {
  const appDir = join(consumerDir, "vite-app");
  cpSync(fixtureDir, appDir, { recursive: true });

  // A per-run marker makes the content assertion impossible to satisfy with an
  // incidental static string: this token only exists in the Markdown file.
  const marker = `FOLIO_CONSUMER_${randomBytes(8).toString("hex")}`;
  const markdownPath = join(appDir, "content", "docs", "hello.md");
  const markdown = readFileSync(markdownPath, "utf8");
  assert.ok(
    markdown.includes(MARKER_PLACEHOLDER),
    `[fixture] FAIL ${markdownPath} has no ${MARKER_PLACEHOLDER} placeholder`,
  );
  writeFileSync(markdownPath, markdown.replaceAll(MARKER_PLACEHOLDER, marker));

  // FOL-025: turn the copied app into a real Git repository so the installed
  // tarball must read local history itself. The committer date is fixed, making
  // the expected metadata deterministic; only `publishedAt` is explicit in the
  // frontmatter, so `updatedAt` can only come from this commit.
  const gitFixtureDate = "2024-01-02T03:04:05+08:00";
  const git = (args) => {
    const result = spawnSync("git", args, {
      cwd: appDir,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_AUTHOR_DATE: gitFixtureDate,
        GIT_COMMITTER_DATE: gitFixtureDate,
      },
    });
    if (result.status !== 0) {
      throw new Error(
        `[fixture] FAIL git ${args.join(" ")}: ${(result.stderr ?? "").trim()}`,
      );
    }
    return result.stdout;
  };
  git(["init", "-q"]);
  git(["config", "user.name", "Folio Tarball Consumer"]);
  git(["config", "user.email", "folio-consumer@example.test"]);
  git(["config", "commit.gpgsign", "false"]);
  git(["config", "core.autocrlf", "false"]);
  git(["add", "-A"]);
  git(["commit", "-q", "-m", "consumer fixture"]);

  // Strict Bundler-mode consumer check, independent of any workspace or local
  // virtual-module declaration. Compile against only the installed tarball.
  const types = spawnSync(process.execPath, [typescriptCli, "-p", "tsconfig.json"], {
    cwd: appDir,
    encoding: "utf8",
    timeout: 300_000,
  });
  if (types.error || types.status !== 0) {
    throw new Error(
      "[types] FAIL independent Bundler-mode TypeScript consumer: " +
        (types.error?.message ?? `exit ${types.status}\n${types.stdout}\n${types.stderr}`),
    );
  }
  log("[types]    ok  strict Bundler-mode tsc resolves virtual:folio/content without a local declaration");

  // A virtual-only TypeScript program never imports the Folio package entry:
  // TypeScript does not discover declarations from unrelated installed packages.
  // Explicit package type registration, not a consumer-side ambient shim, is
  // the supported integration path for that program shape.
  const virtualOnly = spawnSync(process.execPath, [typescriptCli, "-p", "tsconfig.virtual-only.json"], {
    cwd: appDir,
    encoding: "utf8",
    timeout: 300_000,
  });
  if (virtualOnly.error || virtualOnly.status !== 0) {
    throw new Error(
      "[types] FAIL virtual-only TypeScript consumer with package types registered: " +
        (virtualOnly.error?.message ?? `exit ${virtualOnly.status}\n${virtualOnly.stdout}\n${virtualOnly.stderr}`),
    );
  }
  log("[types]    ok  virtual-only strict tsc loads installed Folio types via compilerOptions.types");

  const viteCli = join(consumerDir, "node_modules", "vite", "bin", "vite.js");
  assert.ok(
    existsSync(viteCli),
    `[install] FAIL the consumer installation has no Vite CLI at ${viteCli}`,
  );

  const runBuild = (outDir, contentDir) =>
    spawnSync(process.execPath, [viteCli, "build", "--logLevel", "warn"], {
      cwd: appDir,
      encoding: "utf8",
      timeout: 300_000,
      env: {
        ...process.env,
        FOLIO_CONSUMER_OUT_DIR: outDir,
        FOLIO_CONSUMER_CONTENT_DIR: contentDir,
      },
    });

  const positive = runBuild("dist", "content");
  if (positive.status !== 0) throw buildFailure(positive);
  log(`[build]    ok  vite build (staticRoutes: false) wrote ${join(appDir, "dist")}`);

  const indexHtml = readFileSync(join(appDir, "dist", "index.html"), "utf8");
  assert.ok(
    /<script[^>]+type="module"/.test(indexHtml),
    "[build] FAIL the built index.html has no module script",
  );

  const positiveBundle = readBundle(join(appDir, "dist"));
  assert.ok(
    positiveBundle.files.length > 0,
    "[build] FAIL vite build produced no JavaScript assets",
  );
  assert.ok(
    positiveBundle.text.includes(marker),
    `[content] FAIL discovery marker ${marker} is missing from the client bundle`,
  );
  assert.ok(
    positiveBundle.text.includes(KNOWN_TITLE),
    `[content] FAIL the Markdown title "${KNOWN_TITLE}" is missing from the client bundle`,
  );
  log(
    `[content]  ok  ${marker} and "${KNOWN_TITLE}" reached the client bundle (${positiveBundle.files.length} JS assets)`,
  );

  // FOL-025: the same virtual-module data must carry the frozen date contract
  // through the installed tarball: the explicit frontmatter value wins, and the
  // Git commit made above supplies updatedAt (committer date normalized to UTC).
  assert.ok(
    positiveBundle.text.includes("2025-06-07T00:09:10.000Z"),
    "[content] FAIL the explicit publishedAt override is missing from the client bundle",
  );
  assert.ok(
    positiveBundle.text.includes("2024-01-01T19:04:05.000Z"),
    "[content] FAIL the Git-derived updatedAt is missing from the client bundle",
  );
  assert.ok(
    positiveBundle.text.includes("git-last-commit"),
    "[content] FAIL the Git date provenance is missing from the client bundle",
  );
  log(
    "[content]  ok  publishedAt override and Git-derived updatedAt reached the client bundle",
  );

  // FOL-020: the fixture imports the public `@uichat-mira/folio/styles.css`
  // entry, so a passing build must emit a stylesheet asset, link it from
  // index.html, and keep the default component rules inside it. Asserting the
  // built asset (not the packaged file) proves the aggregated stylesheet is
  // consumable and reaches a real client bundle.
  const distDir = join(appDir, "dist");
  const cssAssets = cssFiles(distDir);
  assert.ok(
    cssAssets.length > 0,
    "[css] FAIL vite build emitted no CSS asset even though the fixture imports @uichat-mira/folio/styles.css",
  );
  const cssAssetText = cssAssets
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  // Exact selector matching: `.folio-header__wrap` must not satisfy the
  // `.folio-header` requirement in a minified asset.
  const builtSelectors = selectorIndex(cssAssetText);
  const missingSelectors = CONSUMER_CSS_SELECTORS.filter(
    (selector) => !builtSelectors.has(selector),
  );
  assert.equal(
    missingSelectors.length,
    0,
    `[css] FAIL the consumer's built CSS asset is missing ${missingSelectors.length} default rule(s): ${missingSelectors.join(", ")}`,
  );
  const missingTokens = CONSUMER_CSS_TOKENS.filter(
    (token) => !new RegExp(`(?:^|[;{])\\s*${escapeRegExp(token)}\\s*:`).test(cssAssetText),
  );
  assert.equal(
    missingTokens.length,
    0,
    `[css] FAIL the consumer's built CSS asset is missing token declaration(s): ${missingTokens.join(", ")}`,
  );

  const stylesheetRefs = [
    ...indexHtml.matchAll(/<link[^>]+href="([^"]+\.css)"/g),
  ].map((match) => match[1]);
  assert.ok(
    stylesheetRefs.length > 0,
    "[css] FAIL the built index.html does not link a stylesheet",
  );
  for (const ref of stylesheetRefs) {
    const assetPath = join(distDir, ref.replace(/^\/+/, ""));
    assert.ok(
      existsSync(assetPath),
      `[css] FAIL index.html links ${ref} but ${assetPath} does not exist`,
    );
  }
  log(
    `[css]      ok  ${cssAssets.length} CSS asset(s), ${CONSUMER_CSS_SELECTORS.length} exact component/static selectors and ${CONSUMER_CSS_TOKENS.length} tokens reached the built stylesheet`,
  );

  log("[css] full assets " + cssAssets.map((path) => path.slice(distDir.length + 1)).join(", "));
  verifyScopedConsumer({ consumerDir, viteCli, full: cssAssetText, log });

  // Negative control: with no discoverable Markdown the build must still
  // succeed, and the marker must be gone. If the marker survives, the positive
  // assertion was not proving content discovery.
  const negative = runBuild("dist-negative", "content-absent");
  if (negative.status !== 0) throw buildFailure(negative);
  const negativeBundle = readBundle(join(appDir, "dist-negative"));
  assert.ok(
    negativeBundle.files.length > 0,
    "[build] FAIL the negative control build produced no JavaScript assets",
  );
  assert.ok(
    !negativeBundle.text.includes(marker),
    `[content] FAIL marker ${marker} survived a build without Markdown; the content assertion does not prove discovery`,
  );
  log(
    `[content]  ok  negative control without Markdown built and contains no marker`,
  );

  // The prepared app directory is handed back so the static-output check can
  // build the same fixture in the same installation instead of copying it
  // again and paying for another install.
  return { appDir };
}
