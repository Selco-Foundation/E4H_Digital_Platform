import { translateOr, useTranslate } from "@/shared";
import { CHECKBOX_CLASS, Checkbox, cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { AssessmentFacility } from "../../types/assessment-details";
import { AssessmentStatusPill } from "./AssessmentStatusPill";

/** Ticked rows of the page; absent once the plan is closed and nothing can be decided. */
export interface AssessmentFacilitySelection {
  selectedIds: string[];
  onToggleAll: (checked: boolean) => void;
  onToggleOne: (id: string, checked: boolean) => void;
}

export interface AssessmentFacilityListProps {
  facilities: AssessmentFacility[];
  /** Where a facility leads: its assessment details. */
  rowPath: (facility: AssessmentFacility) => string;
  selection?: AssessmentFacilitySelection;
}

const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle";

function useColumns() {
  const { t } = useTranslate();
  return {
    name: translateOr(t, "PM_ASSESSMENT_FACILITY_NAME", "Facility Name"),
    type: translateOr(t, "PM_ASSESSMENT_FACILITY_TYPE", "Facility Type"),
    place: translateOr(t, "PM_ASSESSMENT_DISTRICT_BLOCK", "District / Block"),
    remote: translateOr(t, "PM_ASSESSMENT_REMOTE_STATUS", "Remote Status"),
    onSite: translateOr(t, "PM_ASSESSMENT_ONSITE_STATUS", "On-site Status"),
    result: translateOr(t, "PM_ASSESSMENT_RESULT", "Result"),
    selectAll: translateOr(t, "QC_SELECT_ALL_FACILITIES", "Select all"),
  };
}

/** District, then block in grey, on one line so the row keeps its height. Both are names already. */
function Place({ facility }: { facility: AssessmentFacility }) {
  const title = [facility.district, facility.block].filter(Boolean).join(" / ");
  return (
    <div className="truncate" title={title || undefined}>
      {facility.district || "-"}
      {facility.block ? <span className="text-neutral-500"> / {facility.block}</span> : null}
    </div>
  );
}

const allTicked = (facilities: AssessmentFacility[], selection: AssessmentFacilitySelection) =>
  facilities.length > 0 && facilities.every((facility) => selection.selectedIds.includes(facility.id));

/**
 * The style guide's table, as the installation lists': 40px header and rows, 12px text, every other
 * row Primary_50 starting with the first. A row opens the facility's assessment details.
 */
export function AssessmentFacilityTable({ facilities, rowPath, selection }: AssessmentFacilityListProps) {
  const label = useColumns();
  const navigate = useNavigate();

  const columns = [
    { key: "name", label: label.name, width: "24%" },
    { key: "type", label: label.type, width: "15%" },
    { key: "place", label: label.place, width: "19%" },
    { key: "remote", label: label.remote, width: "14%" },
    { key: "onSite", label: label.onSite, width: "14%" },
    { key: "result", label: label.result, width: "14%" },
  ];

  return (
    // The white card around it belongs to the page.
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[960px] table-fixed border-collapse">
        <colgroup>
          {selection ? <col style={{ width: "48px" }} /> : null}
          {columns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {selection ? (
              <th className="h-10 px-4 py-0">
                <Checkbox
                  checked={allTicked(facilities, selection)}
                  onCheckedChange={(checked) => selection.onToggleAll(checked === true)}
                  aria-label={label.selectAll}
                  className={CHECKBOX_CLASS}
                />
              </th>
            ) : null}
            {columns.map((column) => (
              <th key={column.key} className={HEADER_CELL}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {facilities.map((facility, index) => {
            const path = rowPath(facility);
            return (
              <tr
                key={facility.id}
                className={cn(
                  "h-10 cursor-pointer text-body-12 text-neutral-950 hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={() => {
                  navigate({ to: path }).catch(() => {});
                }}
              >
                {selection ? (
                  <td className="px-4 py-0 align-middle" onClick={(event) => event.stopPropagation()}>
                    <Checkbox
                      checked={selection.selectedIds.includes(facility.id)}
                      onCheckedChange={(checked) => selection.onToggleOne(facility.id, checked === true)}
                      aria-label={facility.name}
                      className={CHECKBOX_CLASS}
                    />
                  </td>
                ) : null}
                <td className={BODY_CELL}>
                  <Link
                    to={path}
                    title={facility.name}
                    className="block min-w-0 truncate hover:text-primary-500 hover:underline"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {facility.name || "-"}
                  </Link>
                </td>
                <td className={BODY_CELL}>
                  <div className="truncate" title={facility.facilityType}>
                    {facility.facilityType || "-"}
                  </div>
                </td>
                <td className={BODY_CELL}>
                  <Place facility={facility} />
                </td>
                <td className={BODY_CELL}>
                  <AssessmentStatusPill status={facility.remoteStatus} />
                </td>
                <td className={BODY_CELL}>
                  <AssessmentStatusPill status={facility.onSiteStatus} />
                </td>
                <td className={BODY_CELL}>
                  <AssessmentStatusPill status={facility.result} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Phone-width list, as the installation lists': one card per facility with the table's fields as
 * "Label: value" lines. The name's link covers the card; the checkbox sits above it.
 */
export function AssessmentFacilityCardList({ facilities, rowPath, selection }: AssessmentFacilityListProps) {
  const label = useColumns();

  const fieldsFor = (facility: AssessmentFacility): Array<{ key: string; label: string; value: ReactNode; isChip?: boolean }> => [
    { key: "type", label: label.type, value: facility.facilityType || "-" },
    { key: "place", label: label.place, value: <Place facility={facility} /> },
    { key: "remote", label: label.remote, value: <AssessmentStatusPill status={facility.remoteStatus} />, isChip: true },
    { key: "onSite", label: label.onSite, value: <AssessmentStatusPill status={facility.onSiteStatus} />, isChip: true },
    { key: "result", label: label.result, value: <AssessmentStatusPill status={facility.result} />, isChip: true },
  ];

  return (
    <div className="flex flex-col gap-4">
      {selection ? (
        <label className="flex items-center gap-2 px-3 text-body-12 text-neutral-950">
          <Checkbox
            checked={allTicked(facilities, selection)}
            onCheckedChange={(checked) => selection.onToggleAll(checked === true)}
            aria-label={label.selectAll}
            className={CHECKBOX_CLASS}
          />
          <span>{label.selectAll}</span>
        </label>
      ) : null}
      <ul className="flex flex-col gap-4">
        {facilities.map((facility) => (
          <li
            key={facility.id}
            className="relative flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
          >
            <div className="flex min-w-0 items-center gap-2">
              {selection ? (
                <Checkbox
                  checked={selection.selectedIds.includes(facility.id)}
                  onCheckedChange={(checked) => selection.onToggleOne(facility.id, checked === true)}
                  aria-label={facility.name}
                  className={`${CHECKBOX_CLASS} relative z-10`}
                />
              ) : null}
              <Link
                to={rowPath(facility)}
                title={facility.name}
                className="min-w-0 truncate text-body-10 text-neutral-950 after:absolute after:inset-0 after:rounded-xl"
              >
                {facility.name || "-"}
              </Link>
            </div>
            <dl className="flex flex-col gap-2">
              {fieldsFor(facility).map((field) => (
                <div key={field.key} className={field.isChip ? "flex items-center gap-2" : "flex items-start gap-1"}>
                  <dt className="shrink-0 text-body-12 text-neutral-500">{field.label}:</dt>
                  <dd className="min-w-0 truncate text-body-13 text-neutral-950">{field.value}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
