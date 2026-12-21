import type { FolioListPageNavigation } from "../../core/list-pagination";

export type FolioListPaginationProps = {
  page: FolioListPageNavigation;
  labels?: {
    navigation?: string;
    previous?: string;
    next?: string;
    position?: (page: number, pageCount: number) => string;
  };
};

export function FolioListPagination({ page, labels }: FolioListPaginationProps) {
  if (page.pageCount <= 1) return null;
  return (
    <nav className="folio-list-pagination" aria-label={labels?.navigation ?? "列表分页"}>
      {page.previous ? <a href={page.previous} rel="prev">{labels?.previous ?? "上一页"}</a> : null}
      <a href={page.current} aria-current="page">
        {labels?.position?.(page.number, page.pageCount) ?? `第 ${page.number} 页 / 共 ${page.pageCount} 页`}
      </a>
      {page.next ? <a href={page.next} rel="next">{labels?.next ?? "下一页"}</a> : null}
    </nav>
  );
}
