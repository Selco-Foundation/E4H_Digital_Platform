import { toOptionalString, toOptionalStrings, toPagedSearch, type PagedRouteSearch } from "@/ui";

/** The organisation lists' filters and page, kept in the URL. */
export interface OrgListRouteSearch extends PagedRouteSearch {
  /** An `OrgStatus` code. */
  status?: string;
}

/** The users table's filters and page, kept in the organisation page's URL. */
export interface OrgUsersRouteSearch extends PagedRouteSearch {
  /** The picked role groups' keys. */
  roles?: string[];
}

export function toOrgListSearch(search: Record<string, unknown>): OrgListRouteSearch {
  return { ...toPagedSearch(search), status: toOptionalString(search.status) };
}

export function toOrgUsersSearch(search: Record<string, unknown>): OrgUsersRouteSearch {
  return { ...toPagedSearch(search), roles: toOptionalStrings(search.roles) };
}
