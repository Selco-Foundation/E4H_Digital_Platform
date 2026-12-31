import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { HrmsEmployee } from "../api/hrms";
import type { JurisdictionBoundaries } from "../utils/boundary-util";
import { createSessionStorage } from "./session-persistence";

interface JurisdictionState {
  boundaries: JurisdictionBoundaries | null;
  hrmsUser: HrmsEmployee | null;
  setJurisdictionData: (data: {
    boundaries: JurisdictionBoundaries;
    hrmsUser: HrmsEmployee;
  }) => void;
  clearJurisdiction: () => void;
}

export const useJurisdictionStore = create<JurisdictionState>()(
  persist(
    (set) => ({
      boundaries: null,
      hrmsUser: null,
      setJurisdictionData: ({ boundaries, hrmsUser }) =>
        set({ boundaries, hrmsUser }),
      clearJurisdiction: () =>
        set({
          boundaries: null,
          hrmsUser: null,
        }),
    }),
    {
      name: "sem-jurisdiction",
      // Follows the auth session: localStorage when remembered, sessionStorage otherwise.
      storage: createSessionStorage(),
    },
  ),
);
