// FOL-020 (Issue #111): the aggregated stylesheet must stay equivalent to its
// ordered sources, and the content gate must actually reject the regressions it
// claims to catch. These tests run against the built `dist/styles.css` (the
// workspace `npm test` builds first), plus synthetic multi-source manifests and
// mutated copies of the real stylesheet.
import postcss from "postcss";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { aggregateStyles } from "../scripts/build-styles.mjs";
import { STYLE_SOURCES } from "../styles/manifest.mjs";
import { CONTENT_SHARED_SELECTORS } from "../styles/contract.mjs";
import { verifyStylesheet } from "../scripts/verify-styles.mjs";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stylesheetPath = join(packageRoot, "dist", "styles.css");
const stylesheet = readFileSync(stylesheetPath, "utf8");

function withTempDir(run) {
  const directory = mkdtempSync(join(tmpdir(), "folio-styles-test-"));
  try {
    return run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function failureIds(css, directory) {
  const file = join(directory, "mutated.css");
  writeFileSync(file, css);
  return verifyStylesheet({ file }).failures.map((failure) => failure.id);
}

test("dist/styles.css preserves every registered module stylesheet in manifest order", () => {
  assert.equal(STYLE_SOURCES[0], "src/styles.css", "tokens and global rules stay first");
  assert.deepEqual(
    STYLE_SOURCES.slice(1),
    [
      "src/ui/header/header.css",
      "src/styles/content.css",
      "src/ui/share/share.css",
      "src/ui/document-body/document-body.css",
      "src/ui/markdown/markdown.css",
      "src/ui/search/search.css",
      "src/ui/app/app.css",
      "src/ui/home/home.css",
      "src/ui/home/portal.css",
      "src/ui/entry-list/entry-list.css",
      "src/ui/article-archive/article-archive.css",
      "src/styles/responsive.css",
      "src/ui/home/editorial.css",
      "src/ui/docs-shell/docs-shell.css",
      "src/ui/page-nav/page-nav.css",
      "src/ui/doc-meta/doc-meta.css",
      "src/ui/tree-nav/tree-nav.css",
      "src/ui/toc/toc.css",
      "src/ui/popover/popover.css",
      "src/ui/header/header-popover.css",
      "src/ui/footer/footer.css",
    ],
    "the Header, DocNav, TOC, Popover and Footer styles use the existing single-entry CSS aggregator",
  );
  const aggregated = aggregateStyles({ packageRoot });
  assert.equal(
    stylesheet,
    aggregated.css,
    "the public stylesheet must exactly match all registered sources in cascade order",
  );
  for (const { text } of aggregated.sources) {
    assert.ok(text.trim().length > 100, "each registered stylesheet must contain real rules");
  }
});

test("Markdown h2 is a heading, not an implicit horizontal separator", () => {
  const rule = stylesheet.match(/\.folio-markdown h2\s*\{([^}]*)\}/);
  assert.ok(rule, "public stylesheet must include the Markdown h2 rule");
  assert.match(rule[1], /font:/, "keep the existing heading typography");
  assert.match(rule[1], /margin:\s*var\(--folio-reading-section-title-margin\)/, "keep section spacing owned by the reading preset");
  assert.doesNotMatch(rule[1], /border(?:-top)?\s*:/, "Markdown headings must not add separators");
  assert.doesNotMatch(rule[1], /padding-top\s*:/, "remove compensatory padding with the border");
});

test("navigation selection is a restrained state, not an elevated card", () => {
  const row = stylesheet.match(/\.folio-tree-nav__row\.is-active,[^{]*\{([^}]*)\}/);
  assert.ok(row, "selected navigation row must be styled");
  assert.match(row[1], /background:\s*var\(--folio-surface-soft\)/);
  assert.doesNotMatch(row[1], /var\(--folio-surface-card\)/);
  assert.match(row[1], /color:\s*var\(--folio-ink\)/);
  assert.doesNotMatch(stylesheet, /\.folio-tree-nav__row\.is-active::before\s*\{/,
    "selected navigation must not draw an ink edge marker");
});

test("inline code is recessed while fenced code retains its own palette", () => {
  const inline = stylesheet.match(/\.folio-markdown code\s*\{([^}]*)\}/);
  const fenced = stylesheet.match(/\.folio-markdown pre code\s*\{([^}]*)\}/);
  assert.ok(inline && fenced, "both inline and fenced code must remain styled");
  assert.match(inline[1], /background:\s*var\(--folio-surface-soft\)/);
  assert.match(inline[1], /color:\s*var\(--folio-body-strong\)/);
  assert.doesNotMatch(inline[1], /var\(--folio-surface-card\)/);
  assert.match(fenced[1], /background:\s*none/);
  assert.match(fenced[1], /color:\s*var\(--folio-code-fg\)/);
  assert.match(fenced[1], /font:\s*14px\/1\.65 var\(--folio-font-mono\)/,
    "fenced code must not inherit the smaller inline-code shorthand");
});

test("Pearl reading typography can breathe without recoloring site navigation", () => {
  const root = stylesheet.match(/:root\s*\{([^}]*)\}/);
  const pearl = stylesheet.match(/:root:where\(:not\(\[data-folio-preset\]\), \[data-folio-preset="pearl"\]\)\s*\{([^}]*)\}/);
  const markdown = stylesheet.match(/\.folio-markdown\s*\{([^}]*)\}/);
  const prose = stylesheet.match(/\.folio-markdown p,\s*\.folio-markdown li\s*\{([^}]*)\}/);
  const paragraphs = stylesheet.match(/\.folio-markdown > p\s*\{([^}]*)\}/);
  assert.ok(root && pearl && markdown && prose && paragraphs);
  assert.match(root[1], /--folio-prose-body:\s*var\(--folio-body\)/);
  assert.match(root[1], /--folio-prose-leading:\s*1\.78/);
  assert.match(root[1], /--folio-prose-paragraph-gap:\s*1em/);
  assert.match(pearl[1], /--folio-prose-body:\s*var\(--folio-body-strong\)/);
  assert.match(pearl[1], /--folio-prose-leading:\s*1\.95/);
  assert.match(pearl[1], /--folio-prose-paragraph-gap:\s*1\.2em/);
  assert.match(markdown[1], /line-height:\s*var\(--folio-prose-leading\)/);
  assert.match(prose[1], /color:\s*var\(--folio-prose-body\)/);
  assert.match(paragraphs[1], /margin-block-end:\s*var\(--folio-prose-paragraph-gap\)/);
});

test("Pearl uses Old Style and Songti for reading and home headings", () => {
  const root = stylesheet.match(/:root\s*\{([^}]*)\}/);
  const pearl = stylesheet.match(/:root:where\(:not\(\[data-folio-preset\]\), \[data-folio-preset="pearl"\]\)\s*\{([^}]*)\}/);
  const heading = stylesheet.match(/\.folio-markdown h2\s*\{([^}]*)\}/);
  const article = stylesheet.match(/\.folio-doc-page > h1,\s*\.folio-hero h1\s*\{([^}]*)\}/);
  const docs = stylesheet.match(/\.folio-doc-main > h1\s*\{([^}]*)\}/);
  assert.ok(root && pearl && heading && article && docs);
  assert.match(root[1], /--folio-font-reading-heading:\s*var\(--folio-font-display\)/);
  assert.match(root[1], /--folio-font-article-title:\s*var\(--folio-font-sans\)/);
  assert.match(root[1], /--folio-reading-heading-weight:\s*500/);
  assert.match(pearl[1], /--folio-font-reading-heading:\s*"Iowan Old Style", "Songti SC"/);
  assert.match(pearl[1], /--folio-font-article-title:\s*var\(--folio-font-reading-heading\)/);
  assert.match(pearl[1], /--folio-reading-heading-weight:\s*400/);
  assert.match(root[1], /--folio-reading-section-title-font:[^;]*var\(--folio-font-reading-heading\)/);
  assert.match(pearl[1], /--folio-reading-section-title-font:[^;]*var\(--folio-font-reading-heading\)/);
  assert.match(root[1], /--folio-reading-article-title-font:[^;]*var\(--folio-font-article-title\)/);
  assert.match(root[1], /--folio-reading-doc-title-font:[^;]*var\(--folio-font-reading-heading\)/);
  assert.match(heading[1], /font:\s*var\(--folio-reading-section-title-font\)/);
  assert.match(article[1], /font:\s*var\(--folio-reading-article-title-font\)/);
  assert.match(docs[1], /font:\s*var\(--folio-reading-doc-title-font\)/);
});

test("built-in home titles follow the theme heading font and weight", () => {
  const sourceRules = [
    ["src/ui/home/home.css", 3],
    ["src/ui/home/portal.css", 3],
    ["src/ui/home/editorial.css", 3],
    ["src/ui/entry-list/entry-list.css", 1],
  ];
  for (const [file, expected] of sourceRules) {
    const css = readFileSync(join(packageRoot, file), "utf8");
    const families = css.match(/font-family:\s*var\(--folio-font-reading-heading\)/g) ?? [];
    const weights = css.match(/font-weight:\s*var\(--folio-reading-heading-weight\)/g) ?? [];
    assert.equal(families.length, expected, `${file} title families must follow the preset`);
    assert.equal(weights.length, expected, `${file} title weights must follow the preset`);
    assert.doesNotMatch(css, /font-family:\s*"Songti SC"/, `${file} must not hardcode the serif stack`);
  }
  const pearl = stylesheet.match(/:root:where\(:not\(\[data-folio-preset\]\), \[data-folio-preset="pearl"\]\)\s*\{([^}]*)\}/);
  assert.ok(pearl);
  assert.match(pearl[1], /--folio-reading-heading-weight:\s*400/);
  assert.match(pearl[1], /--folio-font-reading-heading:\s*"Iowan Old Style", "Songti SC"/);
});

test("Pearl restrained study A keeps reading type roles separate from other presets", () => {
  const root = stylesheet.match(/:root\s*\{([^}]*)\}/);
  const pearl = stylesheet.match(/:root:where\(:not\(\[data-folio-preset\]\), \[data-folio-preset="pearl"\]\)\s*\{([^}]*)\}/);
  const article = stylesheet.match(/\.folio-doc-page > h1,\s*\.folio-hero h1\s*\{([^}]*)\}/);
  const docs = stylesheet.match(/\.folio-doc-main > h1\s*\{([^}]*)\}/);
  const h2 = stylesheet.match(/\.folio-markdown h2\s*\{([^}]*)\}/);
  assert.ok(root && pearl && article && docs && h2);
  assert.match(root[1], /--folio-reading-section-title-margin:\s*48px 0 14px/);
  assert.match(root[1], /--folio-reading-article-title-font:\s*650 clamp\(36px, 4\.6vw, 52px\)\/1\.12/);
  assert.match(root[1], /--folio-reading-doc-title-font:\s*var\(--folio-reading-heading-weight\) clamp\(36px, 4\.4vw, 44px\)\/1\.12/);
  assert.match(pearl[1], /--folio-reading-article-title-font:\s*var\(--folio-reading-heading-weight\) clamp\(36px, 4\.6vw, 50px\)\/1\.24/);
  assert.match(pearl[1], /--folio-reading-doc-title-font:\s*var\(--folio-reading-heading-weight\) clamp\(36px, 4\.4vw, 42px\)\/1\.24/);
  assert.match(pearl[1], /--folio-reading-section-title-font:\s*var\(--folio-reading-heading-weight\) 28px\/1\.34/);
  assert.match(pearl[1], /--folio-reading-section-title-margin:\s*54px 0 18px/);
  assert.match(article[1], /font:\s*var\(--folio-reading-article-title-font\)/);
  assert.match(docs[1], /font:\s*var\(--folio-reading-doc-title-font\)/);
  assert.match(h2[1], /font:\s*var\(--folio-reading-section-title-font\)/);
  assert.doesNotMatch(h2[1], /border(?:-top)?\s*:/);
});

test("blockquote surface is semantic and Pearl uses the recessed soft surface", () => {
  const root = stylesheet.match(/:root\s*\{([^}]*)\}/);
  const pearl = stylesheet.match(/:root:where\(:not\(\[data-folio-preset\]\), \[data-folio-preset="pearl"\]\)\s*\{([^}]*)\}/);
  const quote = stylesheet.match(/\.folio-markdown blockquote\s*\{([^}]*)\}/);
  assert.ok(root && pearl && quote);
  assert.match(root[1], /--folio-blockquote-bg:\s*color-mix\(in srgb, var\(--folio-primary\) 10%, transparent\)/);
  assert.match(pearl[1], /--folio-blockquote-bg:\s*var\(--folio-surface-soft\)/);
  assert.match(quote[1], /background:\s*var\(--folio-blockquote-bg\)/);
  assert.match(quote[1], /border-left:\s*3px solid var\(--folio-primary\)/);
});

test("aggregation is deterministic and preserves the manifest order", () =>
  withTempDir((directory) => {
    writeFileSync(join(directory, "tokens.css"), "/* a */\n.a { color: red; }\n");
    writeFileSync(join(directory, "components.css"), "/* b */\n.b { color: blue; }\n");

    const forward = aggregateStyles({
      packageRoot: directory,
      sources: ["tokens.css", "components.css"],
    });
    const backward = aggregateStyles({
      packageRoot: directory,
      sources: ["components.css", "tokens.css"],
    });

    assert.ok(
      forward.css.indexOf(".a {") < forward.css.indexOf(".b {"),
      "the first manifest source must be concatenated first",
    );
    assert.ok(
      backward.css.indexOf(".b {") < backward.css.indexOf(".a {"),
      "swapping the manifest order must swap the output order",
    );
    assert.ok(
      forward.css.includes("}\n\n/* b */"),
      "multi-source output must join sources with exactly one blank line",
    );
    assert.equal(
      forward.css,
      aggregateStyles({
        packageRoot: directory,
        sources: ["tokens.css", "components.css"],
      }).css,
      "aggregation must be deterministic for the same inputs",
    );

    assert.throws(
      () => aggregateStyles({ packageRoot: directory, sources: [] }),
      /at least one package-relative CSS source/,
    );
    assert.throws(
      () =>
        aggregateStyles({
          packageRoot: directory,
          sources: ["tokens.css", "tokens.css"],
        }),
      /duplicate source/,
    );
    assert.throws(
      () => aggregateStyles({ packageRoot: directory, sources: ["missing.css"] }),
      /could not be read/,
    );
  }));

test("the built stylesheet passes the content gate", () => {
  const report = verifyStylesheet({ packageRoot });
  assert.deepEqual(report.failures, [], "dist/styles.css must pass every content check");
  assert.equal(report.bytes, Buffer.byteLength(stylesheet));
  assert.deepEqual(report.sources, STYLE_SOURCES);
});

test("deleting a canonical component rule fails the gate", () =>
  withTempDir((directory) => {
    const mutated = stylesheet.replace(/\.folio-docs-shell \{[^}]*\}/, "");
    assert.notEqual(mutated, stylesheet, "the negative mutation must change the stylesheet");
    assert.ok(
      failureIds(mutated, directory).includes("selectors:docs-shell"),
      "removing the .folio-docs-shell rule must be reported by selectors:docs-shell",
    );
  }));

test("deleting a component rule fails the gate", () =>
  withTempDir((directory) => {
    const mutated = stylesheet.replace(/\.folio-markdown \{[^}]*\}/, "");
    assert.notEqual(mutated, stylesheet, "the negative mutation must change the stylesheet");
    assert.ok(
      failureIds(mutated, directory).includes("selectors:markdown"),
      "removing the .folio-markdown rule must be reported by selectors:markdown",
    );
  }));

test("reordering or removing a token fails the gate", () =>
  withTempDir((directory) => {
    const reordered = stylesheet
      .replace("--folio-primary: #cc785c;", "@@swap@@")
      .replace("--folio-ink: #141413;", "--folio-primary: #cc785c;")
      .replace("@@swap@@", "--folio-ink: #141413;");
    assert.notEqual(reordered, stylesheet, "the token swap must change the stylesheet");
    assert.ok(
      failureIds(reordered, directory).includes("tokens:root"),
      "reordering :root tokens must be reported by tokens:root",
    );

    const removed = stylesheet.replace("--folio-hairline-soft: #ebe6df;", "");
    assert.notEqual(removed, stylesheet, "the token removal must change the stylesheet");
    assert.ok(
      failureIds(removed, directory).includes("tokens:root"),
      "removing a :root token must be reported by tokens:root",
    );
  }));

test("deleting a global rule fails the gate", () =>
  withTempDir((directory) => {
    const mutated = stylesheet.replace("* { box-sizing: border-box; }", "");
    assert.notEqual(mutated, stylesheet, "the negative mutation must change the stylesheet");
    assert.ok(
      failureIds(mutated, directory).includes("globals"),
      "removing the global box-sizing rule must be reported by globals",
    );
  }));

test("moving a component block out of cascade order fails the gate", () =>
  withTempDir((directory) => {
    const block = stylesheet.match(/\.folio-markdown \{[^}]*\}/);
    assert.ok(block, "the stylesheet must contain the .folio-markdown rule");
    const mutated = stylesheet.replace(block[0], "") + `\n${block[0]}\n`;
    assert.ok(
      failureIds(mutated, directory).includes("order:cascade"),
      "moving .folio-markdown after the later families must be reported by order:cascade",
    );
  }));

test("a truncated stylesheet fails the gate", () =>
  withTempDir((directory) => {
    const mutated = stylesheet.replace(/\}\s*$/, "\n");
    assert.ok(
      failureIds(mutated, directory).includes("parse"),
      "dropping the final closing brace must be reported by parse",
    );
  }));

test("the gate CLI exits non-zero for a mutated stylesheet", () =>
  withTempDir((directory) => {
    const mutatedPath = join(directory, "mutated.css");
    writeFileSync(mutatedPath, stylesheet.replace(/\.folio-markdown \{[^}]*\}/, ""));
    const result = spawnSync(
      process.execPath,
      [join(packageRoot, "scripts", "verify-styles.mjs"), "--file", mutatedPath],
      { encoding: "utf8", timeout: 300_000 },
    );
    assert.notEqual(result.status, 0, "the gate must exit non-zero");
    assert.match(
      result.stderr,
      /\[selectors:markdown\] FAIL/,
      "the gate must name the broken invariant on stderr",
    );
  }));

test("content.css owns only the shared page frames", () => {
  const content = readFileSync(join(packageRoot, "src/styles/content.css"), "utf8");
  const selectors = content
    .split("}")
    .flatMap((block) => {
      const [prelude] = block.split("{");
      if (!prelude || prelude.includes("@")) return [];
      return prelude
        .split(",")
        .map((selector) => selector.replace(/\s+/g, " ").trim())
        .filter(Boolean);
    });
  assert.deepEqual(
    selectors,
    [".folio-content", ".folio-doc-page", ".folio-home"],
    "content.css must keep only the shared frame selectors registered in the contract",
  );
  assert.equal(
    CONTENT_SHARED_SELECTORS.join(","),
    selectors.join(","),
    "the ownership contract and the shared source must stay in sync",
  );
});

test("a component rule growing back into content.css fails the ownership gate", () =>
  withTempDir((directory) => {
    const sources = ["src/styles.css", "src/styles/content.css"];
    mkdirSync(join(directory, "src", "styles"), { recursive: true });
    cpSync(join(packageRoot, "src/styles.css"), join(directory, "src/styles.css"));
    writeFileSync(
      join(directory, "src/styles/content.css"),
      ".folio-content { min-width: 0; }\n.folio-markdown { margin-top: 42px; }\n",
    );
    const { css } = aggregateStyles({ packageRoot: directory, sources });
    writeFileSync(join(directory, "styles.css"), css);
    const failures = verifyStylesheet({
      packageRoot: directory,
      sources,
      file: "styles.css",
    }).failures;
    assert.ok(
      failures.some((failure) => failure.id === "ownership:content"),
      "a component rule in content.css must be reported by ownership:content",
    );
  }));

test("scoped entries retain module boundaries and match every public export", () => {
  const samples = {
    tokens: "--folio-ink:",
    header: ".folio-header__wrap",
    footer: ".folio-footer__inner",
    reader: ".folio-docs-shell",
    markdown: ".folio-markdown h1",
    list: ".folio-entry-number",
    search: ".folio-search-overlay",
  };
  for (const [name, sample] of Object.entries(samples)) {
    const url = import.meta.resolve("@uichat-mira/folio/styles/" + name + ".css");
    const css = readFileSync(new URL(url), "utf8");
    assert.ok(css.includes(sample), name);
    assert.ok(css.includes(".folio-scope"), name);
    postcss.parse(css).walkRules((rule) => {
      for (const selector of rule.selectors) {
        assert.match(selector, /^(?:\.folio-scope|:where\(\.folio-scope)/);
        assert.doesNotMatch(selector, /:root|\.folio-(portal|home|hero)/);
      }
    });
    for (const other of Object.values(samples)) {
      if (other !== sample) assert.ok(!css.includes(other), name + " leaked " + other);
    }
  }
});

test("styles:verify rejects missing, modified and reordered scoped assets", () => {
  withTempDir((root) => {
    for (const path of ["package.json", "dist/styles.css", "dist/styles", ...STYLE_SOURCES]) {
      cpSync(join(packageRoot, path), join(root, path), { recursive: true });
    }
    const check = () => verifyStylesheet({ packageRoot: root }).failures.map(({ id }) => id);
    assert.deepEqual(check(), []);
    const path = join(root, "dist/styles/reader.css");
    const original = readFileSync(path, "utf8");
    rmSync(path);
    assert.deepEqual(check(), ["scoped-output"]);
    writeFileSync(path, original + "/* drift */");
    assert.deepEqual(check(), ["scoped-output"]);
    const split = original.indexOf("/* Documentation structure shell */");
    assert.ok(split > 0);
    writeFileSync(path, original.slice(split) + original.slice(0, split));
    assert.deepEqual(check(), ["scoped-output"]);
  });
});
