import { Pagination } from "@/ui";

interface TablePaginationProps {
  totalCount: number | undefined;
  pageOffset: number;
  pageSize: number;
  onChange: (page: { pageOffset: number; pageSize?: number }) => void;
}

/** The page controls under a table; nothing when the table is empty. */
export function TablePagination({ totalCount, pageOffset, pageSize, onChange }: TablePaginationProps) {
  if (!totalCount) {
    return null;
  }
  return (
    <Pagination
      currentPage={Math.floor(pageOffset / pageSize)}
      totalRecords={totalCount}
      pageSizeLimit={pageSize}
      onNextPage={() => onChange({ pageOffset: pageOffset + pageSize })}
      onPrevPage={() => onChange({ pageOffset: Math.max(0, pageOffset - pageSize) })}
      onPageChange={(page) => onChange({ pageOffset: page * pageSize })}
      onPageSizeChange={(size) => onChange({ pageOffset: 0, pageSize: size })}
    />
  );
}
