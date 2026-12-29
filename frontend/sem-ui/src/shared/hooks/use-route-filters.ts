import { useNavigate, useSearch } from "@tanstack/react-router";

/**
 * The current route's search params, already cleaned by its `validateSearch`, and a way to change some
 * of them. The routes' paths are computed at runtime via contextPath(), so there's no typed `Route` to
 * read them from. Replaces the history entry, so Back leaves the page instead of undoing each filter.
 */
export function useRouteFilters<TSearch extends object>(): [TSearch, (patch: Partial<TSearch>) => void] {
  const search: unknown = useSearch({ strict: false });
  const navigate = useNavigate() as unknown as (opts: {
    search: (prev: TSearch) => TSearch;
    replace?: boolean;
  }) => Promise<void>;

  return [
    search as TSearch,
    (patch) => {
      void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
    },
  ];
}
