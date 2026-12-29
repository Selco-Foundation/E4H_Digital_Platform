import { useParams } from "@tanstack/react-router";
import { OrganisationDetailView } from "../../components/details/OrganisationDetailView";

/** Any organisation, opened by a platform admin from the lists. */
export function OrganisationDetailPage() {
  // The route's path is computed at runtime via contextPath(), so there's no typed `Route` to read from.
  const { organisationId = "" } = useParams({ strict: false }) as { organisationId?: string };

  return <OrganisationDetailView organisationId={organisationId} mode="list" />;
}
