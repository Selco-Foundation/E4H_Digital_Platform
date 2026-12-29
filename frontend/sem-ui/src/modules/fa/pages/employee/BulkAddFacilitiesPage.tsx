import {
  EMPTY_BOUNDARY_SELECTION,
  buildBoundaryCodeSelection,
  employeeHomePath,
  translateOr,
  useTranslate,
} from "@/shared";
import {
  BoundaryMultiPicker,
  Button,
  DownloadIcon,
  FormSectionCard,
  INFO_CARD,
  TopBar,
  toast,
} from "@/ui";
import { useCallback, useState } from "react";
import { OnmReadyCard } from "../../components/bulk/OnmReadyCard";
import { UploadFacilitiesCard } from "../../components/bulk/UploadFacilitiesCard";
import { useFaBoundaries } from "../../hooks/use-fa-boundaries";
import { useDownloadFacilityTemplate } from "../../hooks/use-facility-files";
import { boundaryName } from "../../utils/facility-list";
import { facilitiesPath } from "../../utils/paths";

/** Adds many facilities at once: pick the places, download their Excel template, fill it in and upload it. */
export function BulkAddFacilitiesPage() {
  const { t } = useTranslate();
  const [geography, setGeography] = useState(EMPTY_BOUNDARY_SELECTION);
  const [isOnmReady, setIsOnmReady] = useState(false);
  const { data: hierarchy, isLoading } = useFaBoundaries();
  const template = useDownloadFacilityTemplate();
  const placeName = useCallback((code: string) => boundaryName(t, code), [t]);
  const title = translateOr(t, "BULK_ADD", "Bulk Add");

  const downloadTemplate = () => {
    template.mutate(buildBoundaryCodeSelection(geography, hierarchy), {
      onSuccess: () => {
        toast.success(translateOr(t, "FACILITY_TEMPLATE_DOWNLOAD_SUCCESS", "Template downloaded successfully"));
      },
      onError: () => {
        toast.error(translateOr(t, "FACILITY_TEMPLATE_DOWNLOAD_ERROR", "Failed to download the template"));
      },
    });
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: translateOr(t, "CS_COMMON_FACILITIES", "Facilities"), to: facilitiesPath() },
          { label: title },
        ]}
      />
      <FormSectionCard
        {...INFO_CARD}
        title={translateOr(t, "PM_CREATE_PROJECT_HEAD_GEOGRAPHY_DETAILS", "Geography Details")}
        description={translateOr(
          t,
          "FA_BULK_ADD_GEOGRAPHY_DESC",
          "Pick the places the new facilities are in. The template covers only these.",
        )}
      >
        <BoundaryMultiPicker
          value={geography}
          onChange={setGeography}
          hierarchy={hierarchy}
          isLoading={isLoading}
          boundaryName={placeName}
          labels={{
            states: translateOr(t, "PM_CREATE_PROJECT_LABEL_STATE", "State"),
            districts: translateOr(t, "PM_CREATE_PROJECT_LABEL_DISTRICTS", "Districts"),
            blocks: translateOr(t, "PM_CREATE_PROJECT_LABEL_BLOCKS", "Blocks"),
          }}
        />
      </FormSectionCard>
      <FormSectionCard
        {...INFO_CARD}
        title={translateOr(t, "PM_CREATE_PROJECT_HEAD_DOWNLOAD_FACILITY_TEMPLATE", "Download Facility Template")}
        description={translateOr(
          t,
          "PM_CREATE_PROJECT_HEAD_DOWNLOAD_FACILITY_TEMPLATE_DESC",
          "Download the template and fill in the facility details.",
        )}
      >
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={!geography.states.length}
          loading={template.isPending}
          onClick={downloadTemplate}
        >
          <DownloadIcon aria-hidden="true" />
          {translateOr(t, "PM_ACTION_DOWNLOAD_TEMPLATE", "Download Template")}
        </Button>
      </FormSectionCard>
      <OnmReadyCard isOnmReady={isOnmReady} onChange={setIsOnmReady} />
      <UploadFacilitiesCard isOnmReady={isOnmReady} />
    </div>
  );
}
