import { apiClient, tenantId, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  OrganisationPayload,
  OrganisationSearchResponse,
  OrgType,
  OrgUserPayload,
  OrgUserSaveResponse,
  OrgUserSearchResponse,
} from "../types/organisation";

interface PageOptions {
  limit?: number;
  offset?: number;
}

/** The `SearchCriteria` of `/vendor/organisation/v1/_search`. */
export interface OrganisationSearchCriteria {
  id?: string;
  orgType?: OrgType;
  /** Partial match on the organisation's name or code. */
  searchText?: string;
  /** An MDMS `Organisation.OrgStatus` code. */
  orgStatus?: string;
}

/** The `OrgUser` criteria of `/vendor/organisation/v1/user/_search`. */
export interface OrgUserSearchCriteria {
  organizationIds?: string[];
  /** User uuids. */
  userIds?: string[];
  /** Partial match on the user's name. */
  name?: string;
  /** Role codes; a user matches when they hold any of them. */
  roles?: string[];
}

export async function searchOrganisations(
  criteria: OrganisationSearchCriteria,
  options: PageOptions,
  accessToken: string,
  user?: AuthUser | null,
): Promise<OrganisationSearchResponse> {
  const { data } = await apiClient.post<OrganisationSearchResponse>(
    "/vendor/organisation/v1/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      SearchCriteria: { tenantId: tenantId(), ...criteria },
      // This endpoint reads paging from the body and ignores limit/offset query params; the user
      // search below is the other way round.
      Pagination: { limit: options.limit ?? 10, offset: options.offset ?? 0 },
    },
    { params: { tenantId: tenantId() } },
  );

  return data;
}

export async function createOrganisation(
  organisation: OrganisationPayload,
  accessToken: string,
  user?: AuthUser | null,
): Promise<OrganisationSearchResponse> {
  const { data } = await apiClient.post<OrganisationSearchResponse>("/vendor/organisation/v1/_create", {
    RequestInfo: createRequestInfo(accessToken, user),
    organisations: [organisation],
  });

  return data;
}

export async function updateOrganisation(
  organisation: OrganisationPayload,
  accessToken: string,
  user?: AuthUser | null,
): Promise<OrganisationSearchResponse> {
  const { data } = await apiClient.post<OrganisationSearchResponse>("/vendor/organisation/v1/_update", {
    RequestInfo: createRequestInfo(accessToken, user),
    organisations: [organisation],
  });

  return data;
}

export async function searchOrgUsers(
  criteria: OrgUserSearchCriteria,
  options: PageOptions,
  accessToken: string,
  user?: AuthUser | null,
): Promise<OrgUserSearchResponse> {
  const { data } = await apiClient.post<OrgUserSearchResponse>(
    "/vendor/organisation/v1/user/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      OrgUser: { tenantId: tenantId(), ...criteria },
    },
    { params: { tenantId: tenantId(), limit: options.limit ?? 10, offset: options.offset ?? 0 } },
  );

  return data;
}

export async function createOrgUser(
  body: { organizationId: string; user: OrgUserPayload },
  accessToken: string,
  user?: AuthUser | null,
): Promise<OrgUserSaveResponse> {
  const { data } = await apiClient.post<OrgUserSaveResponse>("/vendor/organisation/v1/user/_create", {
    RequestInfo: createRequestInfo(accessToken, user),
    ...body,
  });

  return data;
}

/** `id` is the organisation-user link's id, not the user's uuid. */
export async function updateOrgUser(
  body: { id: string; organizationId: string; user: OrgUserPayload },
  accessToken: string,
  user?: AuthUser | null,
): Promise<OrgUserSaveResponse> {
  const { data } = await apiClient.post<OrgUserSaveResponse>("/vendor/organisation/v1/user/_update", {
    RequestInfo: createRequestInfo(accessToken, user),
    ...body,
  });

  return data;
}

/** `id` is the organisation-user link's id; `userId` is the user's uuid. */
export async function deleteOrgUser(
  body: { id: string; userId: string; organizationId: string },
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post<unknown>("/vendor/organisation/v1/user/_delete", {
    RequestInfo: createRequestInfo(accessToken, user),
    ...body,
  });

  return data;
}
