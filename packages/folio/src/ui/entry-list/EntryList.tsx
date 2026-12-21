import { useContext } from "react";
import { TrailingSlash } from "../RouteLink";
import { Link, useInRouterContext, useHref } from "react-router-dom";
import { resolveEntryList, type FolioEntryListProps, type listDestination } from "../../core/entry-list";

export type { FolioEntryListProps, FolioEntryTagLink, FolioListEntry, FolioListRow } from "../../core/entry-list";

function EntryLink({ link, className, children, group }: {
  link: ReturnType<typeof listDestination>;
  className: string;
  group?: string;
  children: React.ReactNode;
}) {
  if (!link.external && link.href.startsWith("/")) {
    return <Link className={className} data-group={group} to={link.href}>{children}</Link>;
  }
  return <a className={className} data-group={group} href={link.href} target={link.target}
    rel={link.target === "_blank" ? "noopener noreferrer" : undefined}>{children}</a>;
}

function RouterCover({ src, alt }: { src: string; alt: string }) {
  return <img className="folio-entry-cover" src={useHref(src)} alt={alt} loading="lazy" decoding="async" />;
}

export function FolioEntryList(props: FolioEntryListProps) {
  const router = useInRouterContext();
  const trailingSlash = useContext(TrailingSlash);
  const { rows, classes, hasCovers, headingLevel: Heading } = resolveEntryList(props, trailingSlash);
  if (!rows.length) return props.emptyMessage ? <p className="folio-collection-empty">{props.emptyMessage}</p> : null;

  return (
    <div className={classes}>
      {rows.map(({ row, key, number, coverAlt, link, split, category, tags, meta, titleLang, group }) => {
        const inner = <>
          {number && <span className="folio-entry-number" aria-hidden="true">{number}</span>}
          {hasCovers && <span className="folio-entry-cover-slot">
            {row.cover && (router && /^\/(?!\/)/.test(row.cover)
              ? <RouterCover src={row.cover} alt={coverAlt} />
              : <img className="folio-entry-cover" src={row.cover} alt={coverAlt} loading="lazy" decoding="async" />)}
          </span>}
          <div className="folio-entry-copy">
            {category && <span className="folio-entry-category">{category}</span>}
            {row.date && <time className="folio-entry-date" dateTime={row.date}>{row.date}</time>}
            <Heading className="folio-entry-title" lang={titleLang}>
              {split ? <EntryLink className="folio-entry-link" link={link}>{row.title}</EntryLink> : row.title}
            </Heading>
            {row.description && <p className="folio-entry-description">{row.description}</p>}
            {meta.length > 0 && <p className="folio-entry-meta">
              {meta.map((item, i) => typeof item === "string" ? item :
                <EntryLink key={i} className="folio-entry-meta-link" link={item.link}>{item.label}</EntryLink>)}
            </p>}
            {tags.length > 0 && <span className="folio-entry-tags">
              {tags.map(tag => <EntryLink className="folio-entry-tag" link={tag.link} key={tag.link.href}>{tag.label}</EntryLink>)}
            </span>}
          </div>
          <span className="folio-entry-arrow" aria-hidden="true">↗</span>
        </>;
        if (split) return <div className="folio-entry" data-group={group} key={key}>{inner}</div>;
        return <EntryLink className="folio-entry" group={group} link={link} key={key}>{inner}</EntryLink>;
      })}
    </div>
  );
}
