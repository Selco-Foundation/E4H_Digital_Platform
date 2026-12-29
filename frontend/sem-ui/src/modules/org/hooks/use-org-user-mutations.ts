import { useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ORG_SAVE_REFRESH_DELAY_MS, ORG_USER_SAVE_REFRESH_MAX_DELAY_MS } from "../constants/config";
import { createOrgUser, deleteOrgUser, updateOrgUser } from "../services/organisation";
import type { OrgUser, OrgUserPayload } from "../types/organisation";

function useRefreshOrgUsers() {
  const queryClient = useQueryClient();
  return async (delayMs: number) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    await queryClient.invalidateQueries({ queryKey: ["org-users"] });
  };
}

/** Adds a user to the organisation, or updates the one `orgUserId` links to it. */
export function useSaveOrgUser(organisationId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const caller = useAuthStore((state) => state.user);
  const refresh = useRefreshOrgUsers();

  return useMutation({
    mutationFn: ({ orgUserId, user }: { orgUserId?: string; user: OrgUserPayload }) =>
      orgUserId
        ? updateOrgUser({ id: orgUserId, organizationId: organisationId, user }, accessToken!, caller)
        : createOrgUser({ organizationId: organisationId, user }, accessToken!, caller),
    // A user with many jurisdictions takes longer to be written, so the wait grows with them.
    onSuccess: (_response, { user }) =>
      refresh(
        Math.min(ORG_SAVE_REFRESH_DELAY_MS * (1 + user.jurisdiction.length / 100), ORG_USER_SAVE_REFRESH_MAX_DELAY_MS),
      ),
  });
}

/** Removes a user from the organisation, which also stops them logging in. */
export function useDeleteOrgUser(organisationId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const caller = useAuthStore((state) => state.user);
  const refresh = useRefreshOrgUsers();

  return useMutation({
    mutationFn: ({ orgUserId, userId }: Pick<OrgUser, "orgUserId" | "userId">) =>
      deleteOrgUser({ id: orgUserId, userId, organizationId: organisationId }, accessToken!, caller),
    onSuccess: () => refresh(ORG_SAVE_REFRESH_DELAY_MS),
  });
}
