import { createContext, useContext } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { pageHref } from "../core/paths";

export const TrailingSlash = createContext(false);

/** React Router owns the basename. Only format Folio's page destination. */
export function RouteLink({ to, page = true, ...props }: LinkProps & { page?: boolean }) {
  const slash = useContext(TrailingSlash);
  const href = typeof to === "string" ? pageHref(to, page ? "route" : "link", slash) : to;
  return <Link {...props} to={href} />;
}
