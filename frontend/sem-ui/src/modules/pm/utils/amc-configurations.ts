import type { AmcConfiguration, AmcConfigurationListItem } from "../types/amc-plan";
import { formatEpochDdMonthYyyy } from "./date-format";

function textOr(value: string | number | null | undefined): string {
  return value === null || value === undefined || value === "" ? "-" : String(value);
}

/** One AMC configuration as the AMCs list shows it; a missing value shows as "-". */
export function toAmcConfigurationListItem(configuration: AmcConfiguration): AmcConfigurationListItem {
  return {
    id: configuration.id,
    facilityName: textOr(configuration.facility?.facility_name),
    facilityId: textOr(configuration.facility?.facility_id),
    projectName: textOr(configuration.project?.name),
    assetTypes: (configuration.assetTypes ?? [])
      .map((assetType) => ({ name: assetType.name ?? assetType.code ?? "" }))
      .filter((assetType) => assetType.name),
    durationMonths: textOr(configuration.durationMonths),
    visitFrequencyMonths: textOr(configuration.visitFrequencyMonths),
    startDate: formatEpochDdMonthYyyy(configuration.configurationStartDate),
    status: configuration.status ?? "",
  };
}
