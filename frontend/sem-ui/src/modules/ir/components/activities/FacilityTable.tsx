import { translateOr, useTranslate } from "@/shared";
import { Checkbox, cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ReviewFacility } from "../../types/activity-facility";
import { isSelectableFacility } from "../../utils/facility-filters";
import { irActivityReviewPath } from "../../utils/paths";
import { CHECKBOX_CLASS } from "./control-styles";
import { FacilityStatusPill } from "./FacilityStatusPill";
import { RectificationBadge } from "./RectificationBadge";

interface FacilityTableProps {
  planId: string;
  facilities: ReviewFacility[];
  /** Ticked rows of this page. */
  selectedIds: string[];
  /** The header checkbox: every match of the search and filters, on every page. */
  allSelected: boolean;
  onToggleAll: (checked: boolean) => void;
  onToggleOne: (id: string, checked: boolean) => void;
}

const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle";

/**
 * The style guide's table (as the plans list): 40px header and rows, 12px text, every other row
 * Primary_50 starting with the first. Only installations waiting for this reviewer get a checkbox. A
 * row opens the installation's review.
 */
export function FacilityTable({
  planId,
  facilities,
  selectedIds,
  allSelected,
  onToggleAll,
  onToggleOne,
}: FacilityTableProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const hasSelectable = facilities.some(isSelectableFacility);
  const boundaryLabel = (code: string | undefined) => (code ? translateOr(t, `Boundary_${code}`, code) : "-");

  const columns = [
    { key: "facility", label: translateOr(t, "CS_HEALTH_FACILITY", "Facility"), width: "30%" },
    { key: "district", label: translateOr(t, "CS_DISTRICT", "District"), width: "15%" },
    { key: "block", label: translateOr(t, "CS_BLOCK", "Block"), width: "15%" },
    { key: "assigned", label: translateOr(t, "CS_ASSIGNED_TO", "Assigned To"), width: "16%" },
    { key: "status", label: translateOr(t, "CS_STATUS", "Status"), width: "24%" },
  ];

  return (
    // The white card around it (and the approve button under it) belongs to the worklist page.
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[880px] table-fixed border-collapse">
        <colgroup>
          <col style={{ width: "48px" }} />
          {columns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className="h-10 px-4 py-0">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(checked) => onToggleAll(checked === true)}
                // Nothing on this page to approve: "all" would approve rows the reviewer can't see.
                disabled={!hasSelectable}
                aria-label={translateOr(t, "QC_SELECT_ALL_FACILITIES", "Select all")}
                className={CHECKBOX_CLASS}
              />
            </th>
            {columns.map((column) => (
              <th key={column.key} className={HEADER_CELL}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {facilities.map((facility, index) => {
            const path = irActivityReviewPath(planId, facility.id);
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
                <td className="px-4 py-0 align-middle" onClick={(event) => event.stopPropagation()}>
                  {isSelectableFacility(facility) ? (
                    <Checkbox
                      checked={allSelected || selectedIds.includes(facility.id)}
                      onCheckedChange={(checked) => onToggleOne(facility.id, checked === true)}
                      aria-label={facility.facilityName}
                      className={CHECKBOX_CLASS}
                    />
                  ) : null}
                </td>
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
