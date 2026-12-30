import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { AmcConfigurationListItem } from "../../types/amc-plan";
import { pmAmcVisitsPath } from "../../utils/paths";
import { planStatusLabel } from "../../utils/project-labels";
import { ActivityChips } from "../project/ActivityChips";

type Translate = (key: string) => string;

interface AmcColumn {
  key: string;
  label: string;
  value: (configuration: AmcConfigurationListItem) => ReactNode;
  /** A chip beside its label in the phone cards. */
  isChip?: boolean;
}

/**
 * The AMCs list's columns after the facility's name, as installation-ui's; its one Configuration
 * column is split into duration and visit frequency, so every row stays one line high. In the table
 * the asset type chips stay on one line too; the phone cards let them wrap.
 */
export function amcConfigurationColumns(t: Translate, inTable = false): AmcColumn[] {
  return [
    {
      key: "facilityId",
      label: translateOr(t, "CS_HEALTH_FACILITY_ID", "Health Facility ID"),
      value: (configuration) => configuration.facilityId,
    },
    {
      key: "projectName",
      label: translateOr(t, "PM_PROJECT_NAME", "Project Name"),
      value: (configuration) => (
        <span className={LONG_TEXT} title={configuration.projectName}>
          {configuration.projectName}
        </span>
      ),
    },
    {
      key: "assetTypes",
      label: translateOr(t, "AMC_ASSET_TYPES", "Asset Types"),
      // The same success chips as a plan's activities.
      value: (configuration) => <ActivityChips activities={configuration.assetTypes} oneLine={inTable} />,
      isChip: true,
    },
    {
      key: "startDate",
      label: translateOr(t, "AMC_CONFIGURATION_START_DATE", "Start Date"),
      value: (configuration) => configuration.startDate,
    },
    {
      key: "durationMonths",
      label: translateOr(t, "AMC_DURATION_MONTHS", "Duration (Months)"),
      value: (configuration) => configuration.durationMonths,
    },
    {
      key: "visitFrequencyMonths",
      label: translateOr(t, "AMC_VISIT_FREQUENCY_MONTHS", "Visit Frequency (Months)"),
      value: (configuration) => configuration.visitFrequencyMonths,
    },
    {
      key: "status",
      label: translateOr(t, "AMC_STATUS", "Status"),
      value: (configuration) => planStatusLabel(t, "amc", configuration.status),
    },
  ];
}

// The plan tables' cells: one line each, so header and rows keep the design's 40px height.
const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 whitespace-nowrap text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle whitespace-nowrap";
// Free text stops growing its column here and ends in "…", full text on hover.
const LONG_TEXT = "block max-w-60 truncate";

/** The AMCs in the style guide's table, as the plan lists draw it; a row opens its facility's visits. */
export function AmcConfigurationTable({ configurations }: Readonly<{ configurations: AmcConfigurationListItem[] }>) {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const columns = amcConfigurationColumns(t, true);

  return (
    <div className="overflow-x-auto rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={HEADER_CELL}>{translateOr(t, "CS_HEALTH_FACILITY", "Health Facility")}</th>
            {columns.map((column) => (
              <th key={column.key} className={HEADER_CELL}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {configurations.map((configuration, index) => {
            const to = pmAmcVisitsPath(configuration.id);
            return (
              <tr
                key={configuration.id}
                className={cn(
                  "h-10 cursor-pointer text-body-12 text-neutral-950 hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={() => {
                  navigate({ to }).catch(() => {});
                }}
              >
                <td className={BODY_CELL}>
                  <Link
                    to={to}
                    title={configuration.facilityName}
                    className={cn(LONG_TEXT, "hover:text-primary-500 hover:underline")}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {configuration.facilityName}
                  </Link>
                </td>
                {columns.map((column) => (
                  <td key={column.key} className={BODY_CELL}>
                    {column.value(configuration)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
