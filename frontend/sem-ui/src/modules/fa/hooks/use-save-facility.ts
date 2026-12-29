import { useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFacility, updateFacility } from "../services/facility";
import type { FacilityRecord } from "../types/facility";
import { toNewFacility, toUpdatedFacility, type FacilityFormValues } from "../utils/facility-form";

/** Reads the lists again, and the boundaries too: every facility is also a boundary. */
export function useRefreshFacilities() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ["fa-facilities", "boundary", "boundary-hierarchy"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}

export function useCreateFacility() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const refreshFacilities = useRefreshFacilities();

  return useMutation({
    mutationFn: (values: FacilityFormValues) => createFacility(toNewFacility(values), accessToken!, user),
    onSuccess: refreshFacilities,
  });
}

interface FacilityUpdateInput {
  values: FacilityFormValues;
  /** The block the facility moves to, or null when it stays. */
  newBlock: string | null;
}

export function useUpdateFacility(stored: FacilityRecord) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ values, newBlock }: FacilityUpdateInput) =>
      updateFacility(toUpdatedFacility(stored, values, newBlock), accessToken!, user),
    onSuccess: () => {
      // Not waited for: a facility just closed down may no longer be found, which would remove the
      // form before it could lead back to the list.
      for (const key of ["fa-facility", "fa-facilities"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}
