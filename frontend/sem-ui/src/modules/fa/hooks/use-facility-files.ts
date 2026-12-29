import { saveBlob, useAuthStore } from "@/shared";
import { useMutation } from "@tanstack/react-query";
import {
  downloadFacilityTemplate,
  exportFacilities,
  ingestFacilityFile,
  validateFacilityFile,
} from "../services/ingestion";
import { toFacilityFilters, type FacilityListRouteSearch } from "../utils/facility-list";
import { toNamedFile, type NamedFile } from "../utils/files";
import { useRefreshFacilities } from "./use-save-facility";

/** Saves an Excel file of every facility matching the list's search and filters. */
export function useExportFacilities() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useMutation({
    mutationFn: async (filters: FacilityListRouteSearch) => {
      const response = await exportFacilities(toFacilityFilters(filters), accessToken!, user);
      const file = toNamedFile(response, "facilities.xlsx");
      saveBlob(file.data, file.name);
    },
  });
}

/** Saves the Excel template for adding facilities in the given boundaries. */
export function useDownloadFacilityTemplate() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useMutation({
    mutationFn: async (boundaryCodes: string[]) => {
      const response = await downloadFacilityTemplate(boundaryCodes, accessToken!, user);
      const file = toNamedFile(response, "download.xlsx");
      saveBlob(file.data, file.name);
    },
  });
}

export type BulkAddResult =
  | { outcome: "added"; file: NamedFile }
  /** Nothing was added; `file` is the upload with its mistakes marked. */
  | { outcome: "invalidRows"; file: NamedFile; errorCount: number }
  | { outcome: "wrongTemplate" };

interface BulkAddInput {
  file: File;
  isOnmReady: boolean;
}

/** Checks a filled-in template and, when it has no mistakes, adds its facilities. */
export function useBulkAddFacilities() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const refreshFacilities = useRefreshFacilities();

  return useMutation({
    mutationFn: async ({ file, isOnmReady }: BulkAddInput): Promise<BulkAddResult> => {
      let checked;
      try {
        checked = await validateFacilityFile(file, accessToken!, user);
      } catch (error) {
        if ((error as { response?: { status?: number } })?.response?.status === 400) {
          return { outcome: "wrongTemplate" };
        }
        throw error;
      }

      const checkedFile = toNamedFile(checked, file.name);
      const errorCount = Number(checked.headers["x-error-count"]) || 0;
      if (errorCount) {
        return { outcome: "invalidRows", file: checkedFile, errorCount };
      }

      // The checked copy, not the upload: it holds the values the API filled in.
      const added = await ingestFacilityFile(checkedFile.data, isOnmReady, accessToken!, user);
      return { outcome: "added", file: toNamedFile(added, file.name) };
    },
    // Even after a failure: facilities are added row by row, so some may be in.
    onSettled: refreshFacilities,
  });
}
