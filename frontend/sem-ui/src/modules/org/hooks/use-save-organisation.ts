import { useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ORG_SAVE_REFRESH_DELAY_MS } from "../constants/config";
import { createOrganisation, searchOrganisations, updateOrganisation } from "../services/organisation";
import type { OrgType } from "../types/organisation";
import { isOrgPlatformAdmin } from "../utils/access";
import { toNewOrganisation, toUpdatedOrganisation, type OrganisationFormValues } from "../utils/organisation-form";

/** Creates an organisation of `orgType`, or updates `organisationId` when one is given. */
export function useSaveOrganisation(orgType: OrgType, organisationId?: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: OrganisationFormValues) => {
      if (!organisationId) {
        return createOrganisation(toNewOrganisation(orgType, values), accessToken!, user);
      }
      // Read again rather than reused from the page, so fields the form doesn't show go back as they are now.
      const { organisations } = await searchOrganisations({ id: organisationId }, { limit: 1 }, accessToken!, user);
      const stored = organisations?.[0];
      if (!stored) {
        throw new Error(`Organisation ${organisationId} not found`);
      }
      return updateOrganisation(
        toUpdatedOrganisation(stored, values, isOrgPlatformAdmin(user?.roles)),
        accessToken!,
        user,
      );
    },
    onSuccess: async () => {
      await new Promise((resolve) => setTimeout(resolve, ORG_SAVE_REFRESH_DELAY_MS));
      await Promise.all(
        // Users too: a new PoC becomes one of the organisation's users.
        ["org-organisations", "org-organisation-details", "org-users"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
}
