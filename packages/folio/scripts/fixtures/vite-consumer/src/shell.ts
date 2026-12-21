import { enhanceFolioHeader, createFolioAppearanceStore } from "@uichat-mira/folio/shell";
import "@uichat-mira/folio/styles/tokens.css";
import "@uichat-mira/folio/styles/header.css";
import "@uichat-mira/folio/styles/footer.css";

const scope = document.querySelector<HTMLElement>(".folio-scope")!;
const header = scope.querySelector<HTMLElement>("header")!;
const output = document.querySelector("output")!;
const appearance = createFolioAppearanceStore();
const unmount = appearance.mount(scope);
let searches = 0;
const options = { appearance, onSearch: () => { searches++; }, share: { title: "Folio" } };
const previous = enhanceFolioHeader(header, options);
const detach = enhanceFolioHeader(header, options);
previous();

function check(ok: unknown, message: string) {
  if (!ok) throw new Error(message);
}
function escape() {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }));
}

try {
  const panel = header.querySelector<HTMLDetailsElement>(".folio-static-mobile")!;
  const trigger = panel.querySelector("summary")!;
  const group = panel.querySelector<HTMLElement>(".folio-mobile-group > summary")!;
  check(trigger.offsetWidth && panel.querySelectorAll("[data-folio-action]").length === 3, "mobile tools");
  trigger.click();
  group.click();
  check(panel.open && group.parentElement?.hasAttribute("open"), "nested open");
  escape();
  check(panel.open && document.activeElement === group, "group focus");
  escape();
  check(!panel.open && document.activeElement === trigger, "trigger focus");
  trigger.click();
  const before = appearance.getSnapshot().effectiveScheme;
  panel.querySelector<HTMLButtonElement>('[data-folio-action="theme"]')!.click();
  check(scope.dataset.folioTheme !== before, "theme");
  panel.querySelector<HTMLButtonElement>('[data-folio-action="search"]')!.click();
  check(searches === 1 && !panel.open, "search");
  trigger.click();
  document.querySelector("#outside")!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  check(!panel.open, "outside");
  detach();
  trigger.click();
  escape();
  check(panel.open && !header.querySelector("[data-folio-action]"), "native disclosure after teardown");
  trigger.click();
  unmount();
  output.textContent = "PASS";
} catch (error) {
  output.textContent = String(error);
}
