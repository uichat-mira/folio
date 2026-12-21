import { checkHosts } from "./check-hosts";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router-dom";
import {
  createFolioAppearanceStore, FolioApp, FolioAppearanceProvider, FolioHome, FolioMarkdown, useFolioAppearance,
  type FolioAppearanceController, type FolioDoc, type FolioHomeTemplate,
} from "@uichat-mira/folio";
import "@uichat-mira/folio/styles.css";

const config = { title: "Notes", description: "Field notes", collections: [{ path: "/notes", title: "Notes" }] };
const docs: FolioDoc[] = [{
  id: "one", path: "/notes/one", sourcePath: "one.md", title: "First", type: "article",
  group: "", description: "", order: 1, body: "", tags: [], headings: [], data: {},
}];
const source = "~~~js\nconst x = 1\n~~~\n\n~~~mermaid\ngraph TD\nA-->B\n~~~";
let controls: FolioAppearanceController;
function Reader() {
  controls = useFolioAppearance();
  return <FolioMarkdown source={source}/>;
}

const output = document.querySelector("output")!;
const host = document.getElementById("root")!;
const key = "folio-theme-choice";
function check(condition: unknown, message: string) {
  if (!condition) throw Error(output.textContent + " / " + message);
}
function background() {
  return getComputedStyle(host.querySelector(".folio-code-frame")!).backgroundColor;
}
async function diagram(previous?: string) {
  for (let i = 0; i < 200; i++) {
    const node = host.querySelector("[data-mermaid] svg .node rect");
    const fill = node && getComputedStyle(node).fill;
    if (fill && fill !== previous) return fill;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw Error(output.textContent + " / Mermaid did not repaint");
}

async function run() {
  history.replaceState(null, "", "/");
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  let dark = false;
  Object.defineProperty(system, "matches", { get: () => dark });
  const matchMedia = window.matchMedia.bind(window);
  window.matchMedia = query => query === system.media ? system : matchMedia(query);
  for (const app of [false, true]) {
    output.textContent = app ? "App" : "standalone";
    dark = false;
    localStorage.setItem(key, "dark");
    function mount() {
      const root = createRoot(host);
      flushSync(() => root.render(app
        ? <FolioApp config={config} docs={docs} slots={{ home: <Reader/> }}/>
        : <FolioAppearanceProvider><Reader/></FolioAppearanceProvider>));
      return root;
    }
    const root = mount();
    if (app) {
      host.querySelector<HTMLButtonElement>(".folio-search-trigger")!.click();
      await Promise.resolve();
      await Promise.resolve();
      check(document.querySelector("dialog[open] strong")?.textContent === "First", "default suggestions");
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    }
    const header = host.querySelector<HTMLButtonElement>(".folio-theme-toggle");
    check(controls.effectiveScheme === "dark" && background() === "rgb(22, 30, 28)", "saved choice");
    const initial = await diagram();
    flushSync(() => controls.preview({ scheme: "light", preset: "graphite", codePalette: "xuanzhi" }));
    check(controls.effectiveScheme === "light" && background() === "rgb(245, 242, 235)", "preview");
    check(!app || header?.ariaLabel === "切换到暗色模式", "Header drift");
    check(localStorage.getItem(key) === "dark", "preview persisted");
    const light = await diagram(initial);
    flushSync(controls.resetPreview);
    check(controls.effectiveScheme === "dark" && !controls.isPreviewing, "reset");
    check(await diagram(light) === initial, "restored diagram");
    flushSync(() => controls.preview({ scheme: "system", preset: "editorial", codePalette: "xuanmo" }));
    check(controls.effectiveScheme === "light" && background() === "rgb(22, 30, 28)", "independent palette");
    dark = true;
    flushSync(() => system.dispatchEvent(new Event("change")));
    check(controls.effectiveScheme === "dark" && localStorage.getItem(key) === "dark", "system");
    flushSync(() => app ? header!.click() : controls.setScheme("light"));
    check(controls.appearance.preset === "editorial" && controls.appearance.scheme === "light" &&
      localStorage.getItem(key) === "light", "explicit choice");
    root.unmount();
    const again = mount();
    check(!controls.isPreviewing && controls.effectiveScheme === "light" &&
      controls.effectiveCodePalette === "porcelain", "remount");
    again.unmount();
  }
  output.textContent = "static scope";
  const page = document.documentElement;
  const previous = page.dataset.folioTheme;
  const scope = document.createElement("section");
  scope.className = "folio-scope";
  host.append(scope);
  const store = createFolioAppearanceStore();
  const detach = store.mount(scope);
  store.preview({ scheme: "dark", preset: "graphite" });
  check(scope.dataset.folioTheme === "dark" && page.dataset.folioTheme === previous, "leaked theme");
  store.resetPreview();
  check(scope.dataset.folioTheme === "light", "lost explicit choice");
  detach();
  check(!scope.hasAttribute("data-folio-theme"), "stale attribute");
  scope.remove();

  output.textContent = "Mermaid fallback";
  const fallback = createRoot(host);
  const broken = "graph TD\nA-->[";
  flushSync(() => fallback.render(<FolioMarkdown source={"~~~mermaid\n" + broken + "\n~~~"}/>));
  for (let i = 0; i < 200 && !host.querySelector("[data-mermaid] pre:not(:has(code))"); i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  check(host.querySelector("[data-mermaid] pre:not(:has(code))")?.textContent?.trim() === broken, "lost source");
  fallback.unmount();

  output.textContent = "templates";
  const root = createRoot(host);
  for (const template of ["portal", "editorial"] as FolioHomeTemplate[]) {
    flushSync(() => root.render(<MemoryRouter basename="/folio" initialEntries={["/folio/"]}>
      <main><FolioHome config={config} docs={docs} template={template} as="div"/></main>
    </MemoryRouter>));
    check(host.querySelectorAll("main").length === 1 && host.querySelector('a[href="/folio/notes/one"]') &&
      host.querySelector(template === "portal" ? ".folio-home--portal" : ".folio-editorial-home"), template);
  }
  root.unmount();
  output.textContent = "mobile shell";
  const frame = document.createElement("iframe");
  frame.width = "390";
  frame.height = "844";
  frame.src = "/shell/shell.html";
  await new Promise<void>(resolve => {
    frame.onload = () => resolve();
    document.body.append(frame);
  });
  const result = frame.contentDocument?.querySelector("output")?.textContent;
  check(result === "PASS", result ?? "missing shell result");
  for (const base of ["/", "/library/"]) {
    output.textContent = "search " + base;
    await new Promise<void>(resolve => {
      frame.onload = () => resolve();
      frame.src = base + "search.html";
    });
    const progress = frame.contentDocument!.querySelector("output")!;
    for (let i = 0; i < 500 && progress.textContent === "pending"; i++) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    check(progress.textContent === "PASS", "search " + progress.textContent);
  }
  output.textContent = "integrated hosts";
  await checkHosts(frame);
  frame.setAttribute("sandbox", "allow-same-origin");
  for (const [base, width] of [["/", 390], ["/", 1280], ["/library/", 390], ["/library/", 1280]] as const) {
    output.textContent = "reader " + base + " at " + width;
    frame.width = String(width);
    await new Promise<void>(resolve => {
      frame.onload = () => resolve();
      frame.src = base + "essay.html";
    });
    const page = frame.contentDocument!;
    const body = page.querySelector<HTMLElement>("[data-article-body]")!;
    check(page.querySelectorAll("main").length === 1 && page.querySelectorAll("h1").length === 1, "landmarks");
    check(body.offsetWidth && body.getAttribute("aria-label") === 'Text & "notes"', "body marker");
    check(body.innerText.includes("Third paragraph.") && !/Issue 15|Guest author|Recommended|本页目录/.test(body.innerText), "body extraction");
    check(page.querySelector("address")?.innerText === "Guest author", "byline");
    const details = page.querySelector("details")!;
    const summary = details.querySelector("summary")!;
    const desktop = page.querySelector<HTMLElement>(".folio-article-layout > .folio-toc")!;
    if (width === 390) {
      check(!details.open && summary.offsetWidth && summary.innerText === "On this page" && !desktop.offsetWidth, "collapsed");
      summary.click();
      check(details.open && details.querySelector("nav")!.offsetWidth, "expanded");
    } else {
      check(!summary.offsetWidth && desktop.offsetWidth, "desktop rail");
    }
    for (const link of page.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
      check(page.getElementById(decodeURIComponent(link.hash.slice(1))), "missing target " + link.hash);
    }
    const rail = width === 390 ? details : desktop;
    for (const id of ["prose", "old-section"]) {
      (id === "prose" ? page : rail).querySelector<HTMLAnchorElement>('a[href="#' + id + '"]')!.click();
      await new Promise(resolve => setTimeout(resolve, 50));
      check(page.querySelector(":target")?.id === id, "jump " + id);
    }
  }
  for (const [base, width] of [["/", 390], ["/library/", 1280]] as const) {
    output.textContent = "list " + base;
    frame.width = String(width);
    await new Promise<void>(resolve => {
      frame.onload = () => resolve();
      frame.src = base + "list.html";
    });
    const page = frame.contentDocument!;
    const row = page.querySelector<HTMLElement>('[data-group="letters"]')!;
    row.hidden = true;
    check(!row.offsetWidth, "hidden group still rendered");
    row.hidden = false;
    const authors = page.querySelectorAll<HTMLAnchorElement>(".folio-entry-meta-link");
    check(authors.length === 2, "two authors");
    for (const author of authors) {
      const box = author.getClientRects()[0];
      check(page.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === author, "covered link");
      author.focus();
      check(page.activeElement === author && author.tabIndex === 0, "unreachable author");
    }
  }
  output.textContent = "PASS";
}
run().catch(error => { output.textContent = String(error); }).finally(() =>
  fetch("/__result?" + encodeURIComponent(output.textContent ?? "missing result")));
