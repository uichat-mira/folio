import type { FolioSearchItem, FolioSearchPage, FolioSearchSource } from "./search/sources";

export * from "./search/sources";

export type FolioSearchOptions = {
  source: FolioSearchSource;
  root?: HTMLElement;
  trigger?: HTMLElement;
  limit?: number;
  shortcut?: boolean;
  onNavigate?: (item: FolioSearchItem) => void;
};

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function snippet(text: string) {
  const span = element("span");
  for (const [i, part] of text.split(/<mark>([\s\S]*?)<\/mark>/gi).entries()) {
    span.append(i % 2 ? element("mark", "", part) : part);
  }
  return span;
}

let serial = 0;

/** Mount inside the host's theme scope. No document access until explicitly mounted. */
export function createFolioSearch({
  source, root = document.body, trigger, limit = 8, shortcut = true,
  onNavigate = item => location.assign(item.href),
}: FolioSearchOptions) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError("Expected a positive search limit");
  const id = "folio-results-" + ++serial;
  const dialog = element("dialog", "folio-search-overlay");
  dialog.setAttribute("aria-label", "搜索内容");
  const panel = element("section", "folio-search-dialog");
  const bar = element("div", "folio-search-input-wrap");
  const input = element("input");
  input.placeholder = "搜索内容";
  input.autofocus = true;
  input.autocomplete = "off";
  input.setAttribute("aria-label", input.placeholder);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-controls", id);
  const dismiss = element("button", "", "关闭");
  dismiss.type = "button";
  const icon = element("span", "folio-search-lens");
  icon.setAttribute("aria-hidden", "true");
  bar.append(icon, input, dismiss);
  const results = element("div", "folio-search-results");
  results.id = id;
  results.setAttribute("role", "listbox");
  results.setAttribute("aria-label", "搜索结果");
  const status = element("p", "folio-search-empty");
  status.setAttribute("role", "status");
  const action = element("button", "folio-search-action");
  action.type = "button";
  panel.append(bar, results, status, action, element("footer", "folio-search-footer", "↑ ↓ 选择　 Enter 打开　 Esc 关闭"));
  dialog.append(panel);
  root.append(dialog);

  let controller: AbortController | undefined;
  let composing = false;
  let previous: string | undefined;
  let active = -1;
  let opener: HTMLElement | null;
  function select(index: number) {
    const rows = results.children;
    if (!rows.length) return;
    rows[active]?.classList.remove("active");
    rows[active]?.setAttribute("aria-selected", "false");
    active = (index + rows.length) % rows.length;
    const row = rows[active];
    row.classList.add("active");
    row.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", row.id);
    row.scrollIntoView({ block: "nearest" });
  }

  function append(item: FolioSearchItem) {
    const link = element("a");
    link.href = item.href;
    if (!item.href.trim() || !["http:", "https:"].includes(link.protocol)) return;
    const row = element("button");
    const index = results.childElementCount;
    row.type = "button";
    row.tabIndex = -1;
    row.id = id + "-" + index;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", "false");
    row.append(element("strong", "", item.title));
    if (item.excerpt) row.append(snippet(item.excerpt));
    row.onmouseenter = () => select(index);
    row.onclick = () => { close(); onNavigate(item); };
    results.append(row);
  }

  async function request(fetchPage: NonNullable<FolioSearchPage["next"]>) {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    action.hidden = true;
    action.onclick = null;
    status.textContent = "搜索中…";
    const start = results.childElementCount;
    try {
      const { items, next } = await fetchPage(signal);
      if (signal.aborted) return;
      items.forEach(append);
      select(start);
      status.textContent = results.childElementCount || next || !previous ? "" : "没有找到匹配内容";
      if (next) offer("加载更多", next);
    } catch {
      if (signal.aborted) return;
      status.textContent = "搜索失败，请检查索引是否可用";
      offer("重试", fetchPage);
    }
  }

  function offer(label: string, fetchPage: NonNullable<FolioSearchPage["next"]>) {
    action.hidden = false;
    action.textContent = label;
    action.onclick = () => { input.focus(); void request(fetchPage); };
  }

  function update() {
    const query = input.value.trim();
    if (composing || previous === query || !dialog.open) return;
    previous = query;
    active = -1;
    input.removeAttribute("aria-activedescendant");
    results.replaceChildren();
    if (!query && !source.suggestions) {
      controller?.abort();
      status.textContent = "";
      action.onclick = null;
      action.hidden = true;
      return;
    }
    void request(async signal => source(query, { signal, limit }));
  }
  function open() {
    if (dialog.open) return;
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    previous = undefined;
    input.value = "";
    composing = false;
    dialog.showModal();
    input.focus();
    update();
  }
  function close() {
    if (!dialog.open) return;
    composing = false;
    controller?.abort();
    action.onclick = null;
    results.replaceChildren();
    dialog.close();
    opener?.focus();
  }
  input.addEventListener("compositionstart", () => { composing = true; });
  input.addEventListener("compositionend", () => { composing = false; update(); });
  input.oninput = event => { if (!(event as InputEvent).isComposing) update(); };
  input.onkeydown = event => {
    if (composing || event.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") (results.children[active] as HTMLElement | undefined)?.click();
    else if (event.key === "ArrowDown") select(active + 1);
    else if (event.key === "ArrowUp") select(active - 1);
    else return;
    event.preventDefault();
  };
  dialog.oncancel = event => { event.preventDefault(); if (!composing) close(); };
  dialog.onclick = event => { if (event.target === dialog) close(); };
  dismiss.onclick = close;
  const events = new AbortController();
  trigger?.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open();
  }, { signal: events.signal });
  window.addEventListener("keydown", event => {
    if (event.isComposing || composing || event.defaultPrevented) return;
    if (shortcut && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      open();
    } else if (dialog.open && event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }, { signal: events.signal });

  return { open, close, destroy() { close(); events.abort(); dialog.remove(); } };
}
