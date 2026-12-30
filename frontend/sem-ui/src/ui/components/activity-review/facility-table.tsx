import { translateOr, useTranslate, type ReviewFacility } from "@/shared";
import { Link, useNavigate } from "@tanstack/react-router";
import { Checkbox } from "@/ui/components/ui/checkbox";
import { cn } from "@/ui/lib/utils";
import { CHECKBOX_CLASS } from "./checkbox-class";
import { FacilityStatusPill } from "./facility-status-pill";
import { RectificationBadge } from "./rectification-badge";

/** Ticking rows to act on them together; the module decides which rows can be ticked. */
export interface FacilitySelection {
  /** Ticked rows of this page. */
  selectedIds: string[];
  /** The header checkbox: every match of the search and filters, on every page. */
  allSelected: boolean;
  isSelectable: (facility: ReviewFacility) => boolean;
  onToggleAll: (checked: boolean) => void;
  onToggleOne: (id: string, checked: boolean) => void;
}

export interface FacilityListProps {
  facilities: ReviewFacility[];
  /** Where a row leads. */
  rowPath: (facility: ReviewFacility) => string;
  /** Adds the Activity Type column after the facility. */
  showActivityType?: boolean;
  /** Gives the rows checkboxes. */
  selection?: FacilitySelection;
}

const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle";

/**
 * The style guide's table (as the plans list): 40px header and rows, 12px text, every other row
 * Primary_50 starting with the first. With a selection, only selectable rows get a checkbox. A row
 * opens `rowPath`.
 */
export function FacilityTable({ facilities, rowPath, showActivityType = false, selection }: FacilityListProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const hasSelectable = selection ? facilities.some(selection.isSelectable) : false;
  const boundaryLabel = (code: string | undefined) => (code ? translateOr(t, `Boundary_${code}`, code) : "-");

  const columns = [
    { key: "facility", label: translateOr(t, "CS_HEALTH_FACILITY", "Facility"), width: showActivityType ? "26%" : "30%" },
    ...(showActivityType
      ? [{ key: "activity", label: translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type"), width: "14%" }]
      : []),
    { key: "district", label: translateOr(t, "CS_DISTRICT", "District"), width: showActivityType ? "13%" : "15%" },
    { key: "block", label: translateOr(t, "CS_BLOCK", "Block"), width: showActivityType ? "13%" : "15%" },
    { key: "assigned", label: translateOr(t, "CS_ASSIGNED_TO", "Assigned To"), width: showActivityType ? "14%" : "16%" },
    { key: "status", label: translateOr(t, "CS_STATUS", "Status"), width: showActivityType ? "20%" : "24%" },
  ];

  return (
    // The white card around it belongs to the page.
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[880px] table-fixed border-collapse">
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
                  checked={selection.allSelected}
                  onCheckedChange={(checked) => selection.onToggleAll(checked === true)}
                  // Nothing on this page to act on: "all" would act on rows the user can't see.
                  disabled={!hasSelectable}
                  aria-label={translateOr(t, "QC_SELECT_ALL_FACILITIES", "Select all")}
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
                    {selection.isSelectable(facility) ? (
                      <Checkbox
                        checked={selection.allSelected || selection.selectedIds.includes(facility.id)}
                        onCheckedChange={(checked) => selection.onToggleOne(facility.id, checked === true)}
                        aria-label={facility.facilityName}
                        className={CHECKBOX_CLASS}
                      />
                    ) : null}
                  </td>
                ) : null}
                <td className={BODY_CELL}>
                  <div className="flex min-w-0 items-center gap-2">
                    <Link
                      to={path}
                      title={facility.facilityName}
                      className="min-w-0 truncate hover:text-primary-500 hover:underline"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {facility.facilityName || "-"}
                    </Link>
                    {facility.isRectificationSite ? <RectificationBadge /> : null}
                  </div>
                </td>
                {showActivityType ? (
                  <td className={BODY_CELL}>
                    {/* Backend free text: shown as it is. */}
                    <div className="truncate" title={facility.activityType}>
                      {facility.activityType || "-"}
                    </div>
                  </td>
                ) : null}
                <td className={BODY_CELL}>
                  <div className="truncate">{boundaryLabel(facility.district)}</div>
                </td>
                <td className={BODY_CELL}>
                  <div className="truncate">{boundaryLabel(facility.block)}</div>
                </td>
                <td className={BODY_CELL}>
                  <div className="truncate" title={facility.assignedTo}>
                    {facility.assignedTo || "-"}
                  </div>
                </td>
                <td className={BODY_CELL}>
                  <FacilityStatusPill status={facility.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
