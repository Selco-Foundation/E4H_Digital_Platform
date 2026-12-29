import { searchCurrentUser, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { profilePhotoUrl } from "../utils/profile-photo";

/** Invalidated by the Profile page when a save may have changed the photo. */
export const CURRENT_USER_PHOTO_KEY = "current-user-photo";

/** The signed-in employee's profile photo URL, or undefined when there is none. */
export function useCurrentUserPhoto(): string | undefined {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const uuid = user?.uuid;

  const { data } = useQuery({
    queryKey: [CURRENT_USER_PHOTO_KEY, uuid, employeeTenantId],
    enabled: Boolean(uuid && employeeTenantId && accessToken),
    queryFn: () => searchCurrentUser(uuid!, employeeTenantId!, accessToken!, user),
    select: (profile) => profilePhotoUrl(profile?.photo),
  });

  return data;
}
