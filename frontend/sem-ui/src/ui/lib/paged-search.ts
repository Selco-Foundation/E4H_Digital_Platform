import { PAGE_SIZE_OPTIONS } from "../components/pagination";

/** The page size tables open with. */
const DEFAULT_PAGE_SIZE = 10;

/** A table's search text and page, as kept in the URL. */
export interface PagedRouteSearch {
  /** The text in the search box. */
  search?: string;
  pageOffset: number;
  pageSize: number;
}

export function toOptionalString(value: unknown): string | undefined {
  // The router JSON-parses search values, so a purely numeric text arrives as a number.
  return typeof value === "string" || typeof value === "number" ? String(value) || undefined : undefined;
}

export function toOptionalStrings(value: unknown): string[] | undefined {
  const values = Array.isArray(value) ? value.flatMap((entry) => toOptionalString(entry) ?? []) : [];
  return values.length ? values : undefined;
}

/** For a route's `validateSearch`: anything unusable in the URL falls back to the first page. */
export function toPagedSearch(search: Record<string, unknown>): PagedRouteSearch {
  const pageOffset = Number(search.pageOffset);
  const pageSize = Number(search.pageSize);
  return {
    search: toOptionalString(search.search),
    pageOffset: Number.isInteger(pageOffset) && pageOffset > 0 ? pageOffset : 0,
    pageSize: PAGE_SIZE_OPTIONS.includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE,
  };
}
