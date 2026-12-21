/** Internal key shared by matching, archive collision checks and the file writer. */
export function normalizeRoutePath(path: string): string {
  return "/" + path.split("/").filter(Boolean).join("/");
}

export function normalizeBasePath(base = "/"): string {
  const path = base.replace(/^\/+|\/+$/g, "");
  return path ? "/" + path + "/" : "/";
}

function splitSuffix(value: string): [string, string] {
  const index = value.search(/[?#]/);
  return index < 0 ? [value, ""] : [value.slice(0, index), value.slice(index)];
}

const external = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/** Router paths have no deployment prefix. Never trim a query or fragment. */
export function folioNavHref(value: string): string {
  if (external.test(value)) return value;
  const [path, suffix] = splitSuffix(value);
  return (path.startsWith("/") ? normalizeRoutePath(path) : path.replace(/\/+$/, "")) + suffix;
}

/** Active navigation compares pathnames. Links retain their full query and hash. */
export function navigationPath(value: string): string {
  const [path] = splitSuffix(value);
  return path.startsWith("/") && !external.test(path) ? normalizeRoutePath(path) : path;
}

/** Keep navigation matching independent of the deployment location. */
export function withDeploymentBase(base: string, href: string): string {
  return href.startsWith("/") && !href.startsWith("//")
    ? normalizeBasePath(base) + href.slice(1)
    : href;
}

type LinkKind = "link" | "route" | "asset";

/** Format a destination before adding the deployment base or Router basename. */
export function pageHref(value: string, kind: LinkKind = "link", trailingSlash = false): string {
  if (kind === "asset" || external.test(value) || /^[?#]/.test(value)) return value;
  if (kind === "link" && !value.startsWith("/")) return value;
  const [path, suffix] = splitSuffix(value);
  if (kind === "link" && /\.[^./]+$/.test(path)) return value;
  const key = normalizeRoutePath(path);
  return (trailingSlash && key !== "/" ? key + "/" : key) + suffix;
}

/**
 * Resolve a site-root link once, before HTML escaping. Use "route" for
 * known pages (including dotted slugs) and "asset" for extensionless files.
 */
export function folioStaticHref(
  base: string,
  value: string,
  kind: LinkKind = "link",
  trailingSlash = false,
): string {
  return withDeploymentBase(base, pageHref(value, kind, trailingSlash));
}
