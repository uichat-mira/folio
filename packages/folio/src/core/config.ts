import { normalizeBasePath } from "./paths";
export { normalizeBasePath } from "./paths";
import type { FolioConfig } from "../types";

export function defineFolioConfig<T extends FolioConfig>(config: T): T {
  return config;
}

export function resolveGithubPagesBase(repository?: string): string {
  if (!repository) return "/";
  const [, name = ""] = repository.split("/");
  if (!name || name.endsWith(".github.io")) return "/";
  return normalizeBasePath(name);
}
