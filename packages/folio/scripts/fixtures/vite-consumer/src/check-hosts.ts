// Drive both sites from outside their client bundles. A sandboxed frame can
// follow real links without executing even the first line of the site script.
export async function checkHosts(frame: HTMLIFrameElement) {
  for (const base of ["/", "/library/"]) {
    let stage = "static without scripts";
    const page = () => frame.contentDocument!;
    const location = () => frame.contentWindow!.location;
    function check(ok: unknown, label: string) {
      if (!ok) throw Error(stage + " " + base + " / " + label + " at " + location().pathname);
    }
    function find(selector: string) {
      const el = page().querySelector<HTMLElement>(selector);
      check(el, "missing " + selector);
      return el!;
    }
    async function until(test: () => unknown, label: string) {
      for (let i = 0; i < 200; i++) {
        if (test()) return;
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      check(false, label);
    }
    async function navigate(path: string, go = () => { frame.src = base + path; }) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error(stage + " timeout " + base + path)), 8000);
        frame.onload = () => { clearTimeout(timer); resolve(); };
        go();
      });
      check(location().pathname === base + path, "route " + location().pathname);
    }
    function article() {
      check(page().querySelectorAll("main").length === 1 && page().querySelectorAll("h1").length === 1,
        "single main and h1");
      const prose = find("main article [data-prose]");
      check(prose.innerText.trim() === "The last paragraph." && prose.offsetWidth, "isolated article text");
      check(find("address").innerText === "Author" && find(".folio-footer").offsetHeight, "article chrome");
    }

    frame.width = "390";
    frame.setAttribute("sandbox", "allow-same-origin");
    await navigate("");
    check(!page().querySelector("[data-folio-action]"), "unexpected enhancement");
    const list = find("main a.folio-entry");
    check(list.innerText.includes("Evening notes") && list.offsetWidth, "visible list");
    await navigate("docs/publication", () => list.click());
    article();
    await navigate("", () => find("header .folio-brand").click());
    find(".folio-static-mobile > summary").click();
    const link = find(".folio-static-mobile nav a");
    check(link.offsetWidth, "native menu");
    await navigate("docs/publication", () => link.click());
    article();

    stage = "enhanced static";
    frame.removeAttribute("sandbox");
    await navigate("");
    const menu = ".folio-static-mobile";
    const action = (name: string) => find(menu + ' [data-folio-action="' + name + '"]');
    find(menu + " > summary").click();
    check(action("share").offsetWidth, "enhanced tools");
    const scope = find(".folio-scope");
    const before = scope.dataset.folioTheme;
    action("theme").click();
    const choice = scope.dataset.folioTheme;
    check(choice && choice !== before, "theme change");
    // Intercept only the platform boundary. Never open a real share sheet.
    let payload: ShareData | undefined;
    Object.defineProperty(frame.contentWindow!.navigator, "share", {
      configurable: true, value: async (data: ShareData) => { payload = data; },
    });
    action("share").click();
    await until(() => action("share").innerText === "已分享", "share status");
    check(payload?.url === location().href && payload.title === page().title, "share data");
    action("search").click();
    check(!find(menu).hasAttribute("open"), "menu closed on search");
    const input = find("dialog[open] input") as HTMLInputElement;
    input.value = "Evening";
    input.dispatchEvent(new Event("input"));
    await until(() => page().querySelector('[role="option"]'), "search results");
    await navigate("docs/publication", () => find('[role="option"]').click());
    article();
    check(find(".folio-scope").dataset.folioTheme === choice, "theme after navigation");

    stage = "React portal";
    frame.width = "1280";
    for (const slash of ["", "/"]) {
      await navigate("portal/", () => { frame.src = base + "portal/" + (slash ? "?directory" : ""); });
      await until(() => page().querySelector("main a.folio-entry"), "portal list");
      const initial = page();
      find("main a.folio-entry").click();
      await until(() => page().querySelector("#portal-body"), "embedded reader");
      check(page() === initial && location().pathname === base + "portal/read" + slash, "router base");
      check(page().querySelectorAll("main").length === 1 &&
        find("main article #portal-body").innerText.trim() === "The last paragraph.", "reader content");
      find("main article a").click();
      await until(() => page().querySelectorAll("main a.folio-entry").length === 2, "back to list");
      page().querySelectorAll<HTMLElement>("main a.folio-entry")[1].click();
      await until(() => page().querySelector("main .folio-markdown"), "FolioApp reader");
      check(page() === initial && location().pathname === base + "blogs/essay" + slash &&
        find("main .folio-markdown").innerText.includes("The last paragraph."), "built-in route");
    }
  }
}
