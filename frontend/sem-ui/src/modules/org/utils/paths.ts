import { contextPath } from "@/shared";
import { ORG_ROUTES } from "../constants/routes";
import type { OrgType } from "../types/organisation";

export function orgListPath(orgType: OrgType) {
  return `/${contextPath()}${orgType === "PLATFORM" ? ORG_ROUTES.platforms : ORG_ROUTES.vendors}`;
}

export function orgDetailPath(organisationId: string) {
  return `/${contextPath()}${ORG_ROUTES.organisations}/${encodeURIComponent(organisationId)}`;
}

export function myOrganisationPath() {
  return `/${contextPath()}${ORG_ROUTES.myOrganisation}`;
}
