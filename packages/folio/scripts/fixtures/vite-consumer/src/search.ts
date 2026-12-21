import { createFolioSearch, createPagefindSource } from "@uichat-mira/folio/search";
import "@uichat-mira/folio/styles/tokens.css";
import "@uichat-mira/folio/styles/search.css";

declare const __INDEX__: boolean;
const root = document.querySelector("main")!;
const trigger = root.querySelector("a")!;
const output = root.querySelector("output")!;
const base = new URL(".", location.href).pathname;
function check(value: unknown, message: string) {
  if (!value) throw Error(message);
}
const wait = () => new Promise(resolve => setTimeout(resolve, 10));
const key = (key: string) => document.activeElement!.dispatchEvent(
  new KeyboardEvent("keydown", { key, ctrlKey: key === "k", bubbles: true, cancelable: true }),
);
const input = () => root.querySelector("input")!;
function query(value: string) {
  input().value = value;
  input().dispatchEvent(new InputEvent("input"));
}
const button = () => root.querySelector<HTMLButtonElement>(".folio-search-action")!;
async function until(test: () => unknown, label: string) {
  for (let i = 0; i < 250; i++) {
    if (test()) return;
    await wait();
  }
  throw Error(label + " " + root.innerText);
}

async function run() {
  let resolveOld!: () => void;
  let calls = 0;
  let path = "";
  const onNavigate = (item: { href: string }) => { path = item.href; };
  const search = createFolioSearch({
    root, trigger, onNavigate,
    async source(term) {
      calls++;
      if (term === "old") await new Promise<void>(resolve => { resolveOld = resolve; });
      if (term === "error") throw Error();
      return { items: [
        { href: "javascript:void(0)", title: "bad" },
        { href: "/1", title: term, excerpt: "<img src=x><mark>字</mark>" },
        { href: "/2", title: "two" },
      ] };
    },
  });
  trigger.focus();
  key("k");
  check(document.activeElement === input(), "focus");
  input().dispatchEvent(new CompositionEvent("compositionstart"));
  query("zh");
  key("Enter");
  check(!calls && !path, "IME");
  input().value = "old";
  input().dispatchEvent(new CompositionEvent("compositionend"));
  query("old");
  query("新");
  resolveOld();
  await wait();
  check(calls === 2 && root.querySelector("strong")?.textContent === "新", "stale");
  check(!root.querySelector("img") && root.querySelector("mark")?.textContent === "字", "unsafe HTML");
  key("ArrowDown");
  key("Enter");
  check(path === "/2" && document.activeElement === trigger, "navigation");
  trigger.click();
  query("error");
  await wait();
  button().click();
  await wait();
  check(calls === 4 && button().textContent === "重试", "retry");
  key("Escape");
  check(!root.querySelector("[open]") && document.activeElement === trigger, "escape");
  search.open();
  input().dispatchEvent(new CompositionEvent("compositionstart"));
  search.close(); // A host can close the dialog without a compositionend event.
  key("k");
  check(document.activeElement === input(), "shortcut after closing during IME");
  search.destroy();
  check(trigger.getAttribute("href") === "archive.html", "fallback");
  if (!__INDEX__) return;

  const source = createPagefindSource({ baseUrl: base });
  const real = createFolioSearch({ root, trigger, source, limit: 1, onNavigate });
  real.open();
  const requests = () => performance.getEntriesByType("resource").filter(e => e.name.includes("/pagefind/"));
  await wait();
  check(!requests().length, "early download");
  query("星辰");
  await until(() => root.querySelector("mark"), "no highlights");
  check(requests().length && root.querySelectorAll("strong").length === 1 && !button().hidden, "first page");
  const fragments = async () => (await fetch(base + "__count", { cache: "no-store" })).text();
  check(await fragments() === "1", "eager fragments");
  button().click();
  await until(() => root.querySelectorAll("strong").length === 2, "next page");
  check(button().hidden && await fragments() === "2", "extra page");
  key("Enter");
  check([base + "one.html", base + "two.html"].includes(path), "wrong base " + path);
  real.open();
  query("排除词");
  await until(() => root.innerText.includes("没有找到"), "ignore");
  root.querySelector<HTMLButtonElement>(".folio-search-input-wrap button")!.click();
  check(!root.querySelector("[open]"), "mobile close");
  real.destroy();
  source.destroy();

  const missing = createPagefindSource({ baseUrl: base, bundlePath: "absent" });
  const retry = createFolioSearch({ root, source: missing });
  retry.open();
  query("星辰");
  await until(() => button().textContent === "重试", "missing index");
  button().click();
  await until(() => performance.getEntriesByType("resource").some(e => e.name.includes("/absent/pagefind.js?retry=1")), "retry import");
  await until(() => root.querySelector("mark"), "index recovery");
  retry.destroy();
  missing.destroy();
}
run().then(() => { output.textContent = "PASS"; }, error => { output.textContent = String(error); });
