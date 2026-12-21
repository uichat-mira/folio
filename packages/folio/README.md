# @uichat-mira/folio

Folio is a Git-native documentation, publishing, and project portal runtime for Vite and React.

It keeps Markdown, navigation, routing, SEO, and static deployment inside a stable package contract while allowing every consumer to keep its own UI, branding, and product-specific behavior.

## Consumer contract

Markdown rendering is trusted-content-only: raw HTML, `::: html`, and Callout bodies are preserved without sanitization. `styles.css` is a whole-site stylesheet, not an isolated embed stylesheet. The default static document shell works without JavaScript, while custom static route bodies are site-owned.

The canonical boundary list, trusted Markdown example, stylesheet caveats, static-mode comparison, and known limitations live in the [Folio consumer contract](https://github.com/uichat-mira/folio/blob/dev/docs/consumer-contract.md). That file is the single source of truth for these rules. It also records the independent [FOL-014 tarball/UI acceptance](https://github.com/uichat-mira/folio/blob/dev/docs/research/fol-014-default-ui-acceptance.md) and the original missing ambient TypeScript declaration for `virtual:folio/content`, included in the published package.

## Install

Folio `0.6.0` adds standalone publishing components and defaults to URLs without a trailing slash. See the [release notes](https://github.com/uichat-mira/folio/releases/tag/folio-v0.6.0).

```bash
npm install @uichat-mira/folio
```

The independent `registry:consumer` test installs the real npm package and verifies strict TypeScript, public exports, Vite content discovery and static output. Source changes continue through `pack:consumer`. For TypeScript projects that import only the virtual module, register `@uichat-mira/folio` in `compilerOptions.types`.

Within this repository the official site in `apps/site` consumes the package through the npm workspace link, not through the registry. The UIChat Mira documentation site (`uichat-mira/uichat-mira-docs`) is the intended first downstream production consumer, but it still depends on `@uichat-mira/docs` and has not migrated yet.

## Vite integration

```ts
import { defineConfig } from "vite";
import { folio } from "@uichat-mira/folio/vite";

export default defineConfig({
  plugins: [
    folio({
      contentDir: "content",
      config: {
        title: "My docs",
        description: "Documentation",
        siteUrl: "https://example.com",
      },
      staticRoutes: true,
    }),
  ],
});
```

The plugin discovers Markdown, parses YAML Frontmatter, and exposes content through `virtual:folio/content`. It can also generate route-level HTML, canonical and social metadata, JSON-LD, `404.html`, `sitemap.xml`, and `robots.txt`.

## Visual presets and code highlighting

Folio `0.2.0` includes the FOL-049 appearance contract. The same
`FolioConfig` drives both React and static output:

```ts
import { defineFolioConfig } from "@uichat-mira/folio";

export default defineFolioConfig({
  title: "Knowledge base",
  description: "Engineering notes and product documentation",
  appearance: {
    preset: "graphite",   // "pearl" | "editorial" | "graphite"
    scheme: "system",    // "light" | "dark" | "system"
    codePalette: "auto", // "auto" | "xuanzhi" | "xuanmo" | "porcelain"
  },
});
```

The **unconfigured defaults** are `pearl + system + auto`. Each preset has
light and dark semantic colors. Graphite is a separate *dark-first visual
preset*, not another Color Scheme. Auto uses Porcelain on light Pearl,
Xuanzhi on other light presets, and Xuanmo on effective dark. A site can
explicitly choose any of the three code palettes without changing the
site's scheme. The built-in **home template** is a
separate concern (FOL-050), not chosen by `appearance.preset`.

Folio still has a **single stylesheet entry**:

```ts
import "@uichat-mira/folio/styles.css";
import "./brand.css"; // optional site-owned token values, loaded afterwards
```

Consumer brand CSS can override public role tokens without copying Header,
DocsShell or Markdown component selectors:

```css
:root {
  --folio-primary: #27695b;
  --folio-reading-frame-width: 1180px;
  --folio-code-bg: #f7f5ef;
}
```

The root frame width variables are inherited into `.folio-shell` rather than
shadowed by it. Code colors are independently exposed as
`--folio-code-bg`, `--folio-code-fg`, `--folio-code-border` and
`--folio-syntax-*`. Mermaid resolves current semantic CSS color tokens at
runtime; it is **not** statically pre-rendered as an SVG.

Static output from `folio({ staticRoutes: true })` uses the same site-level
`appearance` config and sets `data-folio-preset` /
`data-folio-code-palette` on the HTML element. An explicit light/dark scheme
also sets `data-folio-theme`; `system` leaves the mode to the reader's CSS
media preference until JavaScript takes over. In React the user theme choice
is stored only after an explicit toggle in `folio-theme-choice`; an automatic
OS-derived effective color is **not** saved as a user preference.

## Optional PWA integration

Folio can make a consumer site installable and keep readers on the current
deployment, without the consumer writing Service Worker registration, update
event or cache-cleanup code. It is **explicitly opt-in**: `folio()` on its own
still emits no manifest and no Service Worker.

```ts
import { defineConfig } from "vite";
import { folio } from "@uichat-mira/folio/vite";
import { folioPwa } from "@uichat-mira/folio/pwa";

const config = {
  title: "My docs",
  description: "Documentation",
  siteUrl: "https://example.com",
};

export default defineConfig({
  base: "/my-docs/", // optional: the same config works at "/"
  plugins: [
    folio({ contentDir: "content", config, staticRoutes: true }),
    folioPwa({
      config,
      icons: [
        { src: "icon-192.png", sizes: "192x192" },
        { src: "icon-512.png", sizes: "512x512" },
        { src: "icon-maskable.png", sizes: "512x512", purpose: "maskable" },
      ],
      themeColor: "#cc785c",
      backgroundColor: "#faf9f5",
    }),
  ],
});
```

Icons are consumer-owned brand assets under `public/`; Folio never infers icon
sizes from `config.logo` and fails the build when the manifest would not be
installable. `start_url` and `scope` follow the Vite `base` automatically, so a
root and a sub-path deployment need no separate configuration.

`vite-plugin-pwa` and `workbox-window` are **optional peer dependencies**:
install them only when you enable this integration.

```bash
npm install --save-dev vite-plugin-pwa workbox-window
```

### Update prompt

Mount the default prompt once, anywhere in your app:

```tsx
import { FolioPwaUpdatePrompt } from "@uichat-mira/folio/pwa/react";

export function App() {
  return (
    <>
      <Site />
      <FolioPwaUpdatePrompt />
    </>
  );
}
```

The default is `updateMode: "prompt"`: a new deployment is prepared in the
background, an accessible prompt (`role="status"`, keyboard reachable, 40px
targets) appears, and the page reloads **only** after the reader confirms.
"Later" dismisses the prompt for the current update; nothing is force-reloaded
while an article is being read. Update checks run at app start and when the tab
returns to the foreground, throttled to one minute
(`FOLIO_PWA_UPDATE_CHECK_INTERVAL_MS`).

For a custom UI, use the hook — it already wraps the official
`virtual:pwa-register/react` client and the throttle:

```tsx
import { useFolioPwaUpdate } from "@uichat-mira/folio/pwa/react";

function MyPrompt() {
  const {
    needRefresh,
    confirmUpdate,
    dismissUpdate,
    checkForUpdate,
    supported,
    registrationState, // "unsupported" | "registering" | "registered" | "failed"
  } = useFolioPwaUpdate({
    checkIntervalMs: 60_000,
    onRegisterError: (error) => console.warn("PWA registration failed", error),
  });
  if (!needRefresh) return null;
  return (
    <div role="status">
      <span>A new version is available.</span>
      <button onClick={() => void dismissUpdate()}>Later</button>
      <button onClick={() => void confirmUpdate()}>Reload</button>
    </div>
  );
}
```

`<FolioPwaUpdatePrompt render={...} />` replaces the default markup while keeping
the same state machine. `updateMode: "auto"` is an explicit alternative for
sites that accept an immediate reload; it must not be combined with prompt UI.

`supported` tells you whether the browser has the Service Worker API at all, and
`registrationState` distinguishes "not registered yet" from "registered" and
"failed" — derived from the official client's callbacks, not from a second
lifecycle implementation. Registration errors still reach `onRegisterError`, and
the site keeps working without offline support.

Icons are validated: they must be square 192 and 512 (plus any maskable
variant), `src` must resolve to a file in the build output, and
`manifest.icons` may not replace the dedicated `icons` option. Precache entries
also stay content-free — `includeAssets` and `workbox.*` may add static assets,
but an entry that resolves to a generated page fails the build.

### What the integration does and does not do

- **Multi-page safe.** No `navigateFallback`, so an unknown URL still reaches the
  real `404.html` instead of silently rendering the home page.
- **No HTML precache.** Only hashed JS/CSS and the brand assets you list are
  precached. Article and document pages stay online, so a stale body cannot
  outlive a publication.
- **No implicit runtime caching.** No API, authenticated or cross-origin
  responses are cached. `workbox.runtimeCaching` remains an explicit consumer
  decision.
- **Outdated precaches are cleaned** (`cleanupOutdatedCaches`) after activation.
- **Content-only publications are detected.** Folio writes a deterministic
  `folio-version.json` (a hash of every generated HTML page) and injects it into
  the Workbox precache manifest, so editing only Markdown still produces a new
  Service Worker and a visible update — the case a plain asset-hash setup misses.
- **Precache entries are resolved, not pattern-matched.** A directory URL, an
  `index` alias or a percent-encoded path that resolves to a generated page is
  rejected on the emitted worker, including entries injected through
  `workbox.manifestTransforms`. Static assets stay precacheable, and an
  unreadable worker manifest fails the build instead of passing silently.
- **Not implemented:** Web Push, offline article reading, background sync and
  offline writes. `disable: true` builds the site without any PWA output.

## Home page customization

The built-in home page has three supported levels. Without any configuration
the neutral **Portal** home, navigation, SEO metadata and static HTML stay
platform-neutral: headings, descriptions, collections and entries come from
`FolioConfig` and the content model, never from journal-only default copy.
`FolioConfig.collections` remains the only source for collection routes; home
sections do not hardcode `/blogs` or `/projects`.

1. **Use the default Portal.** Set no `home` and no `slots.home`.
2. **Configure the built-in home.** `FolioConfig.home` controls the template,
   block order, visibility, the featured/recent collection source, limits and
   the small amount of copy the design needs. Omit `home.template` for the
   Portal, or set `template: "editorial"` for the publication layout. React and
   the default static build consume the same resolved model.
3. **Take full control.** `slots.home` replaces only the React `/` route.
   `staticRoutes.home` replaces only the generated static `/` route body and
   metadata; it does not require copying every other static route. For a fully
   custom static route list, `renderFolioStaticHome({ config, docs, ... })`
   exposes the same configured body and `resolveFolioHome()` exposes the
   platform-neutral model.

```ts
const config = defineFolioConfig({
  title: "Knowledge base",
  description: "Guides, references and product notes.",
  collections: [
    { path: "/guide", title: "Guide" },
    { path: "/reference", title: "Reference" },
  ],
  home: {
    sections: [
      { type: "intro", title: "Start with the basics" },
      { type: "recent", collection: "/guide", limit: 4 },
      { type: "collections", paths: ["/reference"], limit: 3 },
    ],
  },
});
```

The same `home` contract covers the three common consumer shapes:

```ts
// Documentation / knowledge portal: neutral Portal is the default.
home: {
  sections: [
    { type: "intro", kicker: "Getting started" },
    { type: "recent", collection: "/guide", title: "Recently updated", limit: 6 },
  ],
}

// Brand / product portal: add configured metadata and a public about page.
home: {
  meta: { left: "PRODUCT", right: "DOCS" },
  sections: [
    { type: "intro", kicker: "Product and documentation" },
    { type: "collections", paths: ["/guide", "/blogs"] },
    { type: "about", path: "/info/about", linkLabel: "Read more" },
  ],
}

// Personal publication: Editorial is explicit, never an implicit fallback.
home: {
  template: "editorial",
  meta: { left: "ESSAYS", right: "NOTES" },
  sections: [
    { type: "intro", kicker: "Essays and observations" },
    { type: "featured", collection: "/essays" },
    { type: "recent", collection: "/essays" },
  ],
}
```

Section order is the array order. Omitting `home.sections` keeps the default
`intro`, `featured`, `recent`, `collections`, `about` order; an empty array
renders only the optional meta strip. Empty collections produce an explicit
empty state, a featured/recent block without entries is omitted or shows the
empty/end message, and a configured `path` that does not match a document fails
the build instead of silently falling back. Portal metadata is hidden unless it
is configured; explicit `template: "editorial"` keeps the publication meta and
copy defaults.

For static-only customization, keep the default route set and override `/`:

```ts
const staticBuild: FolioStaticBuildOptions = {
  home: () => ({
    title: "My home",
    description: "The same site, with a custom static home",
    body: '<main><h1>My home</h1><a href="/notes/">Read the notes</a></main>',
  }),
};
```

`staticRoutes.home` is an explicit HTML contract. A React node in `slots.home`
is not serialized into static HTML automatically, and Folio does not add an SSR
renderer for it. Consumers who server-render React own that integration; they
can reuse `resolveFolioHome()` for selection and ordering. When a consumer
supplies a complete `staticRoutes.routes` array, that array remains
authoritative for every route; `home` patches only the `/` route and requires
that array to contain `/`.
The published `0.1.1` package has a built-in home and `slots.home`, but does not
expose the `home` configuration or `staticRoutes.home` contract described here.
See the [consumer contract](https://github.com/uichat-mira/folio/blob/dev/docs/consumer-contract.md).

## Documentation navigation components

FolioTreeNav is the single sidebar renderer for ordinary documentation and
project hierarchies. buildFolioNavigationTree(docs, current, { scopePath? })
creates a unified, React-free tree. Collection/section labels are permanent
non-interactive headings; only content nodes with children expose +/- buttons.
By default a project is attached to a collection only when its route belongs
to that collection's authored directories; an unrelated route is never claimed
because multiple directories happen to share the root path. An explicit
scopePath widens the navigation domain when a consumer intends to combine
distant sections. Identically titled sections in different collections remain
separate, and ambiguous projects retain their own group rather than joining a
random namesake.

FolioApp owns a navigation state provider above individual reading routes:
manual expansion survives switching between technical documents and project
articles within a navigation scope; the selected page's ancestors are opened
on route changes. Selected backgrounds outrank hover backgrounds. Consumers
using FolioTreeNav independently can control expansion via expandedPaths and
onExpandChange. FolioToc remains a separate article-heading navigator.

All components use Folio's single CSS entry and support Router basename and
onNavigate for closing mobile drawers.

For route-aware customization use slots.navigation and slots.docToc.
The navigation callback receives { tree, currentPath, onNavigate } for every
reading page, including ordinary docs and project articles. The same callback
works on desktop and mobile; forward onNavigate to close mobile drawers.
React slots do not modify the static HTML renderer, which continues to emit
the default tree and links for no-JS reading.

## Git-native document metadata

`FolioDocMeta` is a compact editorial byline in the reading shells:
initial/avatar, author, date and estimated reading time. Frontmatter `author`
takes precedence over Git `createdBy`, and `publishedAt` takes precedence
over `createdAt`. The optional object form `author: { name, avatar }`
accepts an explicit root-relative or HTTP(S) image. Git-backed authors use
verified GitHub noreply identities or a bounded, best-effort build-time commit
API lookup for GitHub remotes. Offline or unknown identities use a square
initial avatar. The browser never calls GitHub API or exposes Git author email.
Set `FOLIO_GITHUB_AVATARS=0` to disable build-time API lookups; noreply and
explicit images still work. Editorial authors different from the Git commit
author never inherit that commit author's avatar.

The complete Git history fields remain on `FolioDoc`: first/last commit
timestamps and authors populate `createdAt`, `updatedAt`, `createdBy` and
`updatedBy`, each independently overridable in Frontmatter. `author` and
`publishedAt` remain editorial facts rather than synonyms for Git provenance.
Untracked files have no inferred values; incomplete history never invents a
first commit. `getFolioDocMeta(doc)` preserves the full field model, while
`getFolioDocByline(doc)` is the shared presentation model used by React and
`renderFolioStaticDocMeta(doc)` from `@uichat-mira/folio/vite`.

## Embedded documentation layout

By default the documentation reader follows the viewport. Wrap
`FolioDocsShell` or Folio's static document shell in an existing,
width-constrained element with the `folio-docs-container` class to have
the reader follow that element's width instead. For narrow readers, the
directory moves into the native drawer (a disclosure in static HTML);
sidebars reappear as the reader has room for them. No JavaScript resize
handler is needed. Other pages and unwrapped readers retain their existing layout.

## Previous/next page navigation

FolioPageNav is the exported, presentational previous/next component.
Pass `previous` and/or `next` as `{ path, title }` and optionally `className`
or `ariaLabel`. It returns no markup when neither neighbor exists. With one
neighbor, the opposite column remains empty to preserve alignment.

Default reader ordering comes from `getFolioNavigationNeighbors(tree, currentPath)`
on the same `buildFolioNavigationTree(docs, currentDoc)` as the left sidebar.
Traversal includes embedded project pages and then the next document in the
same collection (e.g., the final component page continues to Reference Index).
Standalone project trees remain bounded to their top-level project. The narrower
`getFolioDocNeighbors` and `getFolioTreeNeighbors` remain available for explicit
consumer use, and `pageNeighbors` can override the default in `FolioDocsShell`.
Static document and project builds follow the identical neighbor resolver and
emit base-aware links. Custom static document renderers can import
`renderFolioStaticPageNav(context, doc)` from `@uichat-mira/folio/vite`
rather than hand-implementing their own pagination. Custom article readers
can supply their own order without reimplementing the markup:
`renderFolioStaticPageNav(context, doc, { pageNeighbors: { previous, next }, ariaLabel: "博客文章分页" })`.
Each neighbor needs only a site-relative `path` and a `title`; Folio adds the
deployment base and escapes text. Passing `pageNeighbors: {}` disables automatic
pagination, while omitting it preserves the existing document ordering.

### Embed an article in a host page (0.6.0 candidate)

The host owns the skip link and main landmark. Use the whole-site stylesheet
or include tokens, Markdown and reader CSS in that order inside a Folio scope.

```ts
import { renderFolioStaticArticleReader } from "@uichat-mira/folio/vite";
import type { FolioDoc } from "@uichat-mira/folio";

export function page(doc: FolioDoc) {
  const reader = renderFolioStaticArticleReader(doc, {
    as: "article",
    bodyAttributes: { id: "prose", "data-article-body": "" },
    beforeTitleHtml: "<span>Issue 15</span>",
    metadataHtml: "<address>Guest author</address>",
    mobileTocSummary: "In this essay",
    footerHtml: "<footer>Further reading</footer>",
  });
  return '<a href="#prose">Skip to text</a><main id="main" class="folio-scope">' + reader + '</main>';
}
```

Extract only `[data-article-body]` to exclude the H1, lede, byline, outline and
footer. The default is still `main` around an `article` body. Setting `as` to
`article` defaults the body to `div`. Other root choices are `section` and
`div`. Use `bodyAs` to select `article`, `section` or `div` explicitly.
`bodyAttributes` accepts string values for `id`, lowercase `data-*` and
`aria-*` markers. Names are checked and values escaped.

Use `toc: false` to suppress both outlines. An empty heading list omits them
automatically. The mobile summary is independent of `mobileTocTitle` and
`desktopTocTitle`. The default renderer removes Markdown H1 lines. All HTML
slots are trusted, including `markdownHtml`. Supply prepared body HTML without
a duplicate title and retain heading IDs matching `doc.headings`.

React's `FolioArticleReader` takes the same layout options alongside
`beforeTitle`, `metadata`, children and `footer`. Custom children remain
unwrapped in legacy calls. A body element or marker opts into a wrapper.
Standalone `renderFolioStaticDocumentBody` also accepts the body options as
its fourth argument.

## Path-derived project hierarchy

Project content can follow a folder convention without a separate navigation
manifest or a parent field:

- projects/alpha/index.md -> /projects/alpha (project overview)
- projects/alpha/story/index.md -> /projects/alpha/story (child article)
- projects/alpha/story/notes/index.md -> /projects/alpha/story/notes (nested article)

With type: project, FolioApp automatically renders the project tree in the
standard reading shell. The overview is a clickable parent and children are
ordered by frontmatter order. Missing overview pages become non-clickable
directory labels instead of broken links. The route path is authoritative:
explicit frontmatter path overrides also change inferred navigation ancestry.

FolioTreeNav renders every left sidebar through FolioTreeBranch. Collection
sections such as API/Deployment are labels, always visible and never toggles.
Content parent titles remain router links; + / − at the far right is a separate
disclosure button sharing one row background, active state and subtle hover.
Selected rows remain visually stronger than hovered rows. The child region
animates to its actual height, while hidden descendants are inert and cannot
receive focus. The animation obeys prefers-reduced-motion.

FolioTreeExpansionProps keeps defaultExpanded, expandedPaths, and
onExpandChange for consumers controlling disclosure state. Setting
collapsible=false removes disclosure buttons and leaves every descendant
link visible and focusable. Static HTML likewise keeps all descendant links
visible without inert controls.

Consumers can call buildFolioNavigationTree(docs, currentDoc, { scopePath })
for a unified documentation and project tree, or buildFolioContentTree for a
standalone hierarchy. FolioTreeNav renders both. The single slots.navigation
callback replaces the entire sidebar for either reading page type; the
consumer receives the assembled Core tree rather than re-deriving it.

The static build uses the same Core content tree. Custom staticRoutes consumers
can call renderFolioStaticProjectShell(context, doc, markdownHtml?) from the
published vite entry. The default static builder uses it automatically for
type: project routes. No separate static project metadata is maintained.

## Site footer

The built-in FolioApp footer remains backward compatible with the original
string config and the no-config default. The structured footer config provides
optional brand identity (including a logo), link groups, copyright,
registration links, and legal destinations. Set footer to false to hide the
default footer, or use slots.footer for full React markup replacement.
The public FolioFooter component can also be composed directly inside a router.

When FolioApp renders its documentation reading shell (both doc and project
pages), ui.footerOnDocs=false hides the site footer and articleFooter together.
The option name is kept for compatibility, but its policy is based on the
rendered layout, not a special case for project routes. Home, articles and
collection indexes are unaffected. Consumers building their own shells can
reuse resolveFolioReaderKind and shouldShowFolioPageFooter to make the same
presentation decision.

The official site uses this structured API, including deployment-base-aware
logo assets; no organization branding or filing claims are baked into the
package. Static route prerendering covers route bodies and does not automatically
render the React app-shell footer.

## React runtime

Use the default lightweight runtime:

```tsx
import { FolioApp } from "@uichat-mira/folio";
import "@uichat-mira/folio/styles.css";
```

Or consume the content model and virtual manifest from an existing React application while preserving its current pages and visual system.

`@uichat-mira/folio/styles.css` is a whole-site default stylesheet: it targets `:root`, `*`, `body`, `a`, and `button, input`, so it assumes Folio owns the document. Importing it into an existing branded page affects that page globally. The [consumer contract](https://github.com/uichat-mira/folio/blob/dev/docs/consumer-contract.md) lists the affected rules and the override guidance.

### Scoped styles for embedded components (0.6.0 candidate)

Choose either the whole-site stylesheet or scoped entries. Import tokens once, the modules you render, then your brand stylesheet. For a reader with Markdown content:

```ts
import "@uichat-mira/folio/styles/tokens.css";
import "@uichat-mira/folio/styles/markdown.css";
import "@uichat-mira/folio/styles/reader.css";
import "./brand.css";
```

```html
<section class="folio-scope" data-folio-preset="editorial" data-folio-theme="light">
  <article class="folio-doc-main">
    <h1>Field notes</h1>
    <div class="folio-markdown"><p>First entry.</p></div>
  </article>
</section>
```

```css
/* brand.css */
.folio-scope {
  --folio-brand-accent: #ac5134;
  --folio-primary-active: #974127;
  --folio-header-height: 0px; /* only for a reader without a sticky header */
}
```

| Public path under `@uichat-mira/folio/styles/` | Contents |
| --- | --- |
| `tokens.css` | Required first. Presets, code palettes, typography and local element defaults |
| `header.css` | Header navigation, mobile panel, popovers and search trigger |
| `markdown.css` | Prose, code, tables, callouts and anchors |
| `list.css` | Article entry list |
| `search.css` | Search dialog, results and pagination |
| `reader.css` | Article and docs layout, title, share, metadata, tree, TOC and page navigation |
| `footer.css` | Footer layouts and logos |

Put the scope on a dedicated **parent** of the components. Keep host controls outside it. Set `data-folio-preset` (pearl, editorial or graphite), `data-folio-theme` (light or dark, omitted for system preference) and optional `data-folio-code-palette` on that parent. Mirror any document-level theme changes there. Host rules can still cascade into the wrapper. Only the search entry includes the search overlay. Portal layouts stay in the whole-site stylesheet.

Use side-effect imports in the order above, skipping unused entries. Each public CSS file is explicitly listed in package exports and sideEffects. No JS import loads CSS automatically. Importing the whole-site stylesheet anywhere in the page reintroduces its document-wide defaults.

### Static header and footer (0.6.0 candidate)

Render at build time with the same navigation, collection documents and
structured footer as React. Pass a route without the deployment base.
The returned HTML uses native links and disclosures, including on mobile.
Use either `/notes` or `/notes/` for a page.
By default Folio 0.6.0 writes `notes.html` and links to `/notes`. Set
`trailingSlash: true` in the site config to write `notes/index.html` and link
to `/notes/`. Preserve this setting for existing directory links on GitHub
Pages unless you arrange redirects. The deployment root keeps its slash.
Custom templates can call `folioStaticHref("/library/", "/notes?q=1#intro")`
to get `/library/notes?q=1#intro`. Pass a third argument of
`"route"` for a dotted slug or `"asset"` for an extensionless file.
Pass `config.trailingSlash` as the fourth argument. Supply unprefixed paths. Pagination callbacks still return final URLs.

```ts
import { renderFolioStaticHeader, renderFolioStaticFooter } from "@uichat-mira/folio/vite";

const site = {
  config: { title: "Notes", description: "Essays", navigation: [{ label: "Read", href: "/notes/" }] },
  base: "/journal/",
};
const header = renderFolioStaticHeader(site, { pathname: "/notes" });
const footer = renderFolioStaticFooter(site);
const html = '<div class="folio-scope">' + header + '<main>…</main>' + footer + '</div>';
```

A Folio static build context can replace `site` directly. Use `brandHtml`
(inside the home link) and `actionsHtml` (once in the header rail) only for
trusted site markup. Configure trusted destinations. Root-relative links and
logo paths receive the base once. The existing whole-site stylesheet works;
for scoped use, include tokens, header and footer CSS even on script-free pages.

Optional browser enhancement, after the header exists:

```ts
import { createFolioAppearanceStore, enhanceFolioHeader } from "@uichat-mira/folio/shell";

const scope = document.querySelector<HTMLElement>(".folio-scope")!;
const appearance = createFolioAppearanceStore();
const unmount = appearance.mount(scope);
const detach = enhanceFolioHeader(scope.querySelector("header")!, {
  appearance,
  onSearch: () => document.querySelector<HTMLDialogElement>("#search")?.showModal(),
  share: { title: document.title },
});

function dispose() {
  detach();
  unmount();
}
```

Omit unavailable tools. Supply the existing mounted store for synchronized
theme labels, or pass `onToggleTheme` to delegate to a host control. The store
takes priority. Initializing the same header again replaces its handlers.
Escape closes the innermost open disclosure and focuses its summary.
`shareFolioPage({ title, text, url })` defaults to the current URL and returns
`shared`, `cancelled`, `copied` or `failed`. Only an absent native share API
uses the copy path. The client entry uses the browser DOM and Folio's own
appearance and sharing code. It imports no React, Router or Vite runtime.

## Markdown compatibility rendering

Consumers with custom page shells can reuse Folio's compatibility renderer instead of maintaining a second static Markdown pipeline:

```ts
import { renderFolioMarkdown } from "@uichat-mira/folio";

const html = renderFolioMarkdown(source, {
  removeH1: true,
});
```

It preserves `::: html` blocks, renders `::: tip` blocks, escapes fenced code, provides a readable Mermaid fallback, and adds stable anchors to level-two through level-four headings (`h2`–`h4`).

> **Trusted content only.** The renderer preserves raw HTML and does not sanitize event attributes, `javascript:` URLs, or unsafe SVG/MathML content. Pass only Markdown that was reviewed and merged by people you trust to publish on the site. Unreviewed pull requests, user submissions, and scraped pages are not supported input in 0.1.0. See the [consumer contract](https://github.com/uichat-mira/folio/blob/dev/docs/consumer-contract.md).

## What the package owns

- Content parsing and normalized entry types
- Configurable built-in home selection, ordering and static home override
- Vite content discovery and hot updates
- Stable route and navigation data
- Markdown and HTML heading extraction
- Reusable Markdown compatibility rendering
- Static publishing and metadata contracts
- GitHub Pages base-path handling

Consumer applications remain responsible for branding, page composition, custom author models, and product-specific interaction.

## Exports

- `@uichat-mira/folio` — content model, React runtime, Markdown rendering, and configuration helpers
- `@uichat-mira/folio/vite` — Markdown discovery, virtual manifests, and static output
- `@uichat-mira/folio/pwa` — optional Vite PWA integration (`folioPwa()`, content version helper)
- `@uichat-mira/folio/pwa/react` — optional update prompt and throttled update hook
- `@uichat-mira/folio/styles.css` — whole-site default stylesheet (not an isolated embed stylesheet)

## Project status

Verified on 2026-11-01:

- **Done** — `0.1.0` public npm bootstrap, independent Registry consumer verification, public entrypoints, local tarball checks and official site's workspace build.
- **Release lineage** — `0.1.0` was bootstrapped manually without a Folio GitHub Release. `0.1.1` is the first actual OIDC-published [Folio GitHub Release](https://github.com/uichat-mira/folio/releases/tag/folio-v0.1.1). The initial post-publish Registry visibility probe timed out while npm processed the package; the workflow rerun passed full Registry consumer acceptance without republishing. This README is not a live status feed.
- **Separate work** — migrate downstream Mira Docs consumers from `@uichat-mira/docs`. Historical MiraDocs tag `v0.1.0` remains untouched. The OIDC publish is evidenced by GitHub Actions; the private npm settings dashboard is a distinct administrative UI.

The predecessor `@uichat-mira/docs` package stays available for existing consumers during migration.

## Standalone appearance and composable homes (0.6.0 candidate)

Use one owner per root. Inside a `FolioApp` slot, call the hook directly.
A standalone React host needs no router for appearance controls:

```tsx
import { FolioAppearanceProvider, useFolioAppearance } from "@uichat-mira/folio";
import "@uichat-mira/folio/styles.css";

function Controls() {
  const { effectiveScheme, effectiveCodePalette, preview, resetPreview, setScheme } = useFolioAppearance();
  return <>
    <output>{effectiveScheme} / {effectiveCodePalette}</output>
    <button onClick={() => preview({ preset: "graphite", scheme: "system", codePalette: "xuanmo" })}>Try Graphite</button>
    <button onClick={resetPreview}>Reset preview</button>
    <button onClick={() => setScheme("dark")}>Save dark</button>
    <button onClick={() => setScheme(null)}>Use site default</button>
  </>;
}

export function Example() {
  return <FolioAppearanceProvider><Controls /></FolioAppearanceProvider>;
}
```

For a static page, use the same state without mounting React or a router:

```ts
import { createFolioAppearanceStore } from "@uichat-mira/folio";

const store = createFolioAppearanceStore({ config: { appearance: { preset: "editorial" } } });
const detach = store.mount();
const unsubscribe = store.subscribe(() => console.log(store.getSnapshot().effectiveScheme));
store.preview({ scheme: "system" });
store.resetPreview();
// When the host is removed:
unsubscribe();
detach();
```

Both owners accept `config` and `ui`. They default to the document element.
For scoped styles, supply the existing `.folio-scope` element via the provider's
`root` prop or `store.mount(element)`. Detaching restores the previous markers
and removes the media listener. Discard the store to end a preview session.
If storage is blocked, explicit choices last for the lifetime of that store.
`setScheme(null)` clears the saved choice. A deliberate choice clears only
the scheme preview, preserving any preset and palette preview.

`preview()` merges a partial **session-only** appearance override; `resetPreview()`
returns to the reader's explicit light/dark choice, then `ui.defaultTheme` /
`config.appearance.scheme`, then the OS preference. The built-in Header toggle
records a deliberate reader choice and wins over a temporary scheme preview;
system resolution never creates a stored choice. `ui.theme: false` retains the
existing fixed-light rendering semantics (even during a scheme preview).

`FolioHome` renders the same Portal/Editorial component used by `FolioApp`'s
default route; `template` overrides only that render, not `config.home`.
Use `as="div"` when embedding inside an existing `main` landmark. It requires
a parent React Router; its `basename` owns the deployment base path.
Runtime previews do not rewrite already-built static HTML or `staticRoutes.home`.

### Shared static and React entry lists (0.6.0 candidate)

```ts
import { renderFolioStaticEntryList, type FolioListEntry } from "@uichat-mira/folio/vite";

const entries: FolioListEntry[] = [{
  title: "An essay", titleLang: "en", href: "/essay?from=archive#part",
  group: "letters", cover: "/covers/essay.webp",
  meta: [
    { label: "One", href: "/authors/one" }, " · ",
    { label: "Two", href: "/authors/two" },
  ],
}];
const html = renderFolioStaticEntryList({
  entries, variant: "shelf", headingLevel: "h3", base: "/library/",
  pagination: { page: 1, pageSize: 10, hrefForPage: n => "/library/?page=" + n },
});
```

Pass the same entries to React's `FolioEntryList` or `FolioListPage` under
a router with the matching basename. Include tokens and list CSS in a
`.folio-scope` or use the default stylesheet. Static HTML needs no client JS.

- Filter and sort before pagination. `group` emits a `data-group` marker.
  The host can hide groups with `hidden`. Set `titleLang` on the title only.
- For existing documents, supply `rowOptions(row, index)` returning any of
  `meta`, `titleLang` and `group`. The zero-based index includes the page and
  `numberOffset`. The callback does not modify the document.
- Plain string metadata keeps the whole-row link. A linked metadata part or
  archive tag makes the title and secondary links independent tab stops.
  All text and attribute values are escaped. There is no raw HTML slot.
- Entry, tag and metadata links accept site-root paths, query or fragment
  references and HTTP(S) URLs without credentials. Use trusted image sources.
  Supply site-root paths without the deployment prefix for links and covers.
  Pagination callbacks return final URLs, including any deployment prefix.
- `renderFolioStaticEntryList` accepts pagination like `FolioListPage`.
  An out-of-range page produces no HTML. Alternatively pass an existing
  `paginateFolioList` result's entries and offset as `entries` and `numberOffset`
  and omit pagination to avoid slicing twice.

### Optional list pagination

`FolioListPage` renders every provided entry unless its `pagination` prop is
set. To opt in, pass `{ page, pageSize, hrefForPage }`: page numbers start at
one, and `hrefForPage` returns the actual public URL, including the deployment
base where applicable. Keep the first page at its existing URL.

Custom layouts can call `paginateFolioList(sortedAndFilteredEntries, options)`
and render its entries with `FolioListPagination`. The result is `null` for an
unavailable page: route that request to your site's normal 404. The paginator
renders standard links, so build each linked route for a static deployment.
Use the same sliced data and navigation in the React and static renders.
The caller still owns filtering, sorting, and route generation. This API
does not change the article reader's previous/next navigation.

## Search (0.6 candidate)

FolioApp uses the existing in-memory `searchFolioDocs` by default. Set
`ui={{ search: false }}` to disable the dialog and shortcut. No search package,
external service or postbuild step is required. Hosts can use the same dialog
and `createFolioDocsSource(docs)` independently of React.

### Optional Pagefind engine

For a site with rendered HTML, install Pagefind in the **consumer** and index
the build directory after rendering, before deployment:

```sh
npm install -D pagefind@1.6.0
npm run build
npx pagefind --site dist
```

Deploy the entire output including `dist/pagefind/`. Skip generation when
serving an existing compatible 1.6 bundle and its matching index. Pagefind reads
HTML on disk, so a client-only app shell cannot supply article text. Give
Chinese pages `<html lang="zh-CN">`. To restrict the index, put
`data-pagefind-body` on each searchable article and `data-pagefind-ignore`
on nested controls. Once using explicit bodies, pages without them are omitted.
Index public material only. See [Pagefind indexing](https://pagefind.app/docs/indexing/).

Static host with a working fallback link:

```html
<div class="folio-scope" id="library">
  <a id="find" href="/library/archive/">搜索</a>
</div>
```

```ts
import { createFolioSearch, createPagefindSource } from "@uichat-mira/folio/search";
import "@uichat-mira/folio/styles/tokens.css";
import "@uichat-mira/folio/styles/search.css";

const source = createPagefindSource({ baseUrl: "/library/" });
const dialog = createFolioSearch({
  root: document.getElementById("library")!,
  trigger: document.getElementById("find")!,
  source, limit: 8,
});
// For an enhanced Folio header, pass { onSearch: dialog.open } to
// enhanceFolioHeader. On teardown call dialog.destroy() and source.destroy().
```

Use `baseUrl: "/"` at the origin root. `bundlePath` defaults to `pagefind/`
relative to the site root and can point at a different trusted directory
containing `pagefind.js`. Results already include the deployment prefix.
Serve over HTTP(S). The first nonblank query imports the generated JS,
then Pagefind loads its index and ranks hits. Only the requested page of
result fragments is read. A failed lookup exposes retry. No implicit fallback
to an in-memory corpus occurs.

React site with the full Folio stylesheet and a stable, site-owned source:

```tsx
import { FolioApp } from "@uichat-mira/folio";
import { createPagefindSource } from "@uichat-mira/folio/search";
import "@uichat-mira/folio/styles.css";

const searchSource = createPagefindSource({ baseUrl: "/library/" });
// Inside the site's render function:
<FolioApp config={config} docs={docs} basePath="/library/" ui={{ searchSource }} />
```

The built-in App source uses router navigation. Custom sources return final
browser URLs and use normal navigation. For a standalone SPA supply
`onNavigate(item)` to the dialog. Set `shortcut: false` when the host owns
Ctrl/Cmd-K. Search does not change how FolioApp supplies route content.

A custom `FolioSearchSource` may defer even its first import:

```ts
import type { FolioSearchSource } from "@uichat-mira/folio/search";
const source: FolioSearchSource = async (query, { signal, limit }) => {
  const index = await import("./my-index");
  return { items: await index.lookup(query, { signal, limit }) };
};
```

Return `{ items: [{ title, href, excerpt? }], next? }`. The optional
`next(signal)` returns a promise for another page. Empty input skips the source
unless it opts in with `suggestions: true`. The dialog ignores superseded
responses and renders text with only literal `<mark>…</mark>` highlights.

## Static share images (0.6 candidate)

Supply measured metadata in the same route as the existing image URL:

```ts
import type { FolioStaticBuildOptions } from "@uichat-mira/folio/vite";

const staticRoutes: FolioStaticBuildOptions = {
  defaultImage: "brand.png",
  image: { type: "image/png", width: 420, height: 420 },
  routes: () => [
    { path: "/", title: "Library", description: "Archive", body: "<main>Library</main>" },
    {
      path: "/issue", title: "Issue", description: "New essays", body: "<main>Issue</main>",
      image: "covers/issue.webp",
      imageMetadata: { type: "image/webp", width: 1086, height: 1448 },
    },
  ],
};
```

Folio selects the route image, then `defaultImage`, then `config.logo`.
The default document routes use `doc.cover` as their route image. Paths
resolve against the deployment base. Absolute HTTP(S) URLs retain their
query strings. With no resolved image, Folio emits no social image tags.

Global `staticRoutes.image` describes the selected default asset only.
When resolved URLs match exactly, `route.imageMetadata` overrides its fields
individually. For a different URL, including a changed query string, only
the route's own values apply. Replacing the image via `staticRoutes.home`
also discards measurements of the previous cover. Provide positive safe
integers in pixels and a bare image MIME type such as `image/webp`.
Invalid or unknown fields are omitted independently. Folio does not fetch
assets, inspect their bytes or infer a type from a filename.

Open Graph and Twitter share the resolved URL. Only HTTPS images get
`og:image:secure_url`. A custom `route.jsonLd` retains its own image.
