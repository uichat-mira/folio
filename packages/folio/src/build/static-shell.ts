import { isFolioNavItemActive, resolveFolioNavigation, type FolioResolvedNavItem } from "../core/navigation";
import type { FolioConfig, FolioDoc, FolioFooterLink } from "../types";
import { folioEscapeHtml as esc } from "./html";
import { folioStaticHref, folioNavHref, withDeploymentBase } from "../core/paths";

type Site = { config: FolioConfig; base?: string };
export type FolioStaticHeaderOptions = {
  /** Route without the deployment base. */
  pathname?: string;
  /** Trusted site markup. The brand is already wrapped in a home link. */
  brandHtml?: string;
  actionsHtml?: string;
};

function urls(base: string, trailingSlash?: boolean) {
  return (path: string, kind?: "asset") => esc(folioStaticHref(base, path, kind, trailingSlash));
}

function navItem(item: FolioResolvedNavItem, path: string, base: string, mobile: boolean) {
  const hrefFor = (path: string) => esc(withDeploymentBase(base, path));
  const active = isFolioNavItemActive(item, path);
  const current = active ? ' aria-current="page"' : "";
  const label = esc(item.label);
  if (item.kind === "link") {
    return `<a href="${hrefFor(item.href)}"${active ? ' class="active"' : ""}${current}>${label}</a>`;
  }
  const name = mobile ? "folio-mobile-group" : "folio-nav-menu";
  const groups = item.groups.map(group => {
    const entries = group.entries.filter(entry => mobile || folioNavHref(entry.href) !== folioNavHref(item.href));
    if (!entries.length) return "";
    const heading = group.label ? `<span class="${name}__${mobile ? "label" : "group-label"}">${esc(group.label)}</span>` : "";
    const links = entries.map(entry => {
      const text = esc(entry.label);
      const description = entry.description ? `<small>${esc(entry.description)}</small>` : "";
      const href = hrefFor(entry.href);
      return mobile
        ? `<a href="${href}"><span>${text}</span>${description}</a>`
        : `<a class="folio-nav-menu__entry" href="${href}"><span class="folio-nav-menu__copy"><strong>${text}</strong>${description}</span></a>`;
    }).join("");
    return mobile
      ? `<div class="folio-mobile-group__section">${heading}${links}</div>`
      : `<div class="folio-nav-menu__group">${heading}<div class="folio-nav-menu__group-entries">${links}</div></div>`;
  }).join("");
  const { eyebrow, title, description } = item.panel;
  const panel = mobile ? `<div class="folio-mobile-group__inner">${groups}</div>`
    : `<div class="folio-nav-menu__head">${eyebrow ? `<span class="folio-nav-menu__eyebrow">${esc(eyebrow)}</span>` : ""}
        <a href="${hrefFor(item.href)}">${esc(title)}</a>${description ? `<p>${esc(description)}</p>` : ""}</div>
      <div class="folio-nav-menu__entries">${groups}</div>`;
  return `<details class="${name}" data-folio-menu>
    <summary class="${name}__trigger${active ? " active" : ""}"${current}>${label}</summary>
    <div class="${name}__panel">${panel}</div>
  </details>`;
}

export function renderFolioStaticHeader(
  { config, base = "/", docs = [] }: Site & { docs?: readonly FolioDoc[] },
  { pathname = "/", brandHtml, actionsHtml }: FolioStaticHeaderOptions = {},
): string {
  const url = urls(base, config.trailingSlash);
  const items = resolveFolioNavigation(config.navigation, docs, config.trailingSlash);
  const brand = brandHtml ?? (config.logo ? `<img src="${url(config.logo, "asset")}" alt="">` : "") + `<span>${esc(config.title)}</span>`;
  const github = config.github ? `<a href="${url(config.github)}">GitHub</a>` : "";
  const desktop = items.map(item => `<li>${navItem(item, pathname, base, false)}</li>`).join("");
  const mobile = items.map(item => navItem(item, pathname, base, true)).join("");
  return `<header class="folio-header${pathname === "/" ? "" : " folio-header--interior"}" data-folio-header>
    <div class="folio-header__wrap">
      <a href="${url("/")}" class="folio-brand">${brand}</a>
      <div class="folio-header__nav">
        <nav class="folio-desktop-nav" aria-label="主导航"><ul class="folio-desktop-nav__list">${desktop}</ul></nav>
        <div class="folio-header-actions">${actionsHtml ?? ""}
          <div class="folio-static-tools" data-folio-tools>${github}</div>
          <details class="folio-static-mobile" data-folio-menu>
            <summary class="folio-mobile-menu-button" aria-label="导航"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></summary>
            <div class="folio-mobile-panel"><nav aria-label="移动端主导航">${mobile}</nav>
              <div class="folio-mobile-panel__actions" data-folio-tools>${github}</div>
            </div>
          </details>
        </div>
      </div>
    </div>
  </header>`;
}

export function renderFolioStaticFooter({ config, base = "/" }: Site): string {
  const { footer } = config;
  if (footer === false) return "";
  if (typeof footer !== "object") return `<footer class="folio-footer">${esc(footer ?? "Built with Folio.")}</footer>`;
  const url = urls(base, config.trailingSlash);
  const link = ({ label, href, newTab }: FolioFooterLink) =>
    `<a href="${url(href)}"${newTab ? ' target="_blank" rel="noopener noreferrer"' : ""}>${esc(label)}</a>`;
  const { brand, groups = [], legal } = footer;
  let identity = "";
  if (brand) {
    const name = brand.name ?? config.title;
    const { logo } = brand;
    const image = (src: string, variant: string) =>
      `<img src="${url(src, "asset")}" alt="${esc(logo?.alt ?? name)}" class="folio-footer__logo${variant}" loading="lazy">`;
    const mark = logo ? image(logo.src, logo.darkSrc ? " folio-footer__logo--light" : "") +
      (logo.darkSrc ? image(logo.darkSrc, " folio-footer__logo--dark") : "")
      : `<span class="folio-footer__brand-text">${esc(name)}</span>`;
    identity = `<div class="folio-footer__identity"><a class="folio-footer__brand" href="${url(brand.href ?? "/")}">${mark}</a>
      ${brand.description ? `<p class="folio-footer__description">${esc(brand.description)}</p>` : ""}</div>`;
  }
  const nav = groups.length ? `<nav class="folio-footer__groups" aria-label="页脚导航">${groups.map(group =>
    `<section class="folio-footer__group"><h2>${esc(group.title)}</h2><ul>${group.links.map(entry => `<li>${link(entry)}</li>`).join("")}</ul></section>`
  ).join("")}</nav>` : "";
  const links = (items: FolioFooterLink[] | undefined, name: string) =>
    items?.length ? `<div class="folio-footer__${name}">${items.map(link).join("")}</div>` : "";
  const bottom = legal ? (legal.copyright === undefined ? "" :
    `<span class="folio-footer__copyright">${esc(legal.copyright)}</span>`) +
    links(legal.registrations, "registrations") + links(legal.links, "legal-links") : "";
  return `<footer class="folio-footer folio-footer--structured"><div class="folio-footer__inner">
    ${identity || nav ? `<div class="folio-footer__main">${identity}${nav}</div>` : ""}
    ${bottom ? `<div class="folio-footer__legal">${bottom}</div>` : ""}
  </div></footer>`;
}
