import { translateOr, useTranslate } from "@/shared";
import { Checkbox } from "@/ui";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { ReviewFacility } from "../../types/activity-facility";
import { isSelectableFacility } from "../../utils/facility-filters";
import { irActivityReviewPath } from "../../utils/paths";
import { CHECKBOX_CLASS } from "./control-styles";
import { FacilityStatusPill } from "./FacilityStatusPill";
import { RectificationBadge } from "./RectificationBadge";

interface FacilityCardListProps {
  planId: string;
  facilities: ReviewFacility[];
  /** Ticked cards of this page. */
  selectedIds: string[];
  /** "Select all": every match of the search and filters, on every page. */
  allSelected: boolean;
  onToggleAll: (checked: boolean) => void;
  onToggleOne: (id: string, checked: boolean) => void;
}

interface CardField {
  key: string;
  label: string;
  value: ReactNode;
  /** A chip beside its label sits 8px away; plain text 4px. */
  isChip?: boolean;
}

/**
 * Phone-width worklist: one card per installation with the table's fields as "Label: value" lines,
 * styled as the mobile design's card. The facility name's link covers the whole card, so a tap
 * anywhere opens the review; the checkbox sits above that link so ticking it doesn't navigate.
 */
export function FacilityCardList({
  planId,
  facilities,
  selectedIds,
  allSelected,
  onToggleAll,
  onToggleOne,
}: FacilityCardListProps) {
  const { t } = useTranslate();
  const hasSelectable = facilities.some(isSelectableFacility);
  const boundaryLabel = (code: string | undefined) => (code ? translateOr(t, `Boundary_${code}`, code) : "-");
  const selectAllLabel = translateOr(t, "QC_SELECT_ALL_FACILITIES", "Select all");

  const fieldsFor = (facility: ReviewFacility): CardField[] => [
    { key: "district", label: translateOr(t, "CS_DISTRICT", "District"), value: boundaryLabel(facility.district) },
    { key: "block", label: translateOr(t, "CS_BLOCK", "Block"), value: boundaryLabel(facility.block) },
    {
      key: "assigned",
      label: translateOr(t, "CS_ASSIGNED_TO", "Assigned To"),
      value: facility.assignedTo || "-",
    },
    {
      key: "status",
      label: translateOr(t, "CS_STATUS", "Status"),
      value: <FacilityStatusPill status={facility.status} />,
      isChip: true,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* The table's header checkbox; phones have no header row to put it in. */}
      <label className="flex items-center gap-2 px-3 text-body-12 text-neutral-950">
        <Checkbox
          checked={allSelected}
          onCheckedChange={(checked) => onToggleAll(checked === true)}
          // Nothing on this page to approve: "all" would approve cards the reviewer can't see.
          disabled={!hasSelectable}
          aria-label={selectAllLabel}
          className={CHECKBOX_CLASS}
        />
        <span className={hasSelectable ? undefined : "text-neutral-400"}>{selectAllLabel}</span>
      </label>
      <ul className="flex flex-col gap-4">
        {facilities.map((facility) => (
          <li
            key={facility.id}
            className="relative flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
          >
            <div className="flex min-w-0 items-center gap-2">
              {isSelectableFacility(facility) ? (
                <Checkbox
                  checked={allSelected || selectedIds.includes(facility.id)}
                  onCheckedChange={(checked) => onToggleOne(facility.id, checked === true)}
                  aria-label={facility.facilityName}
                  className={`${CHECKBOX_CLASS} relative z-10`}
                />
              ) : null}
              <Link
                to={irActivityReviewPath(planId, facility.id)}
                title={facility.facilityName}
                className="min-w-0 truncate text-body-10 text-neutral-950 after:absolute after:inset-0 after:rounded-xl"
              >
                {facility.facilityName || "-"}
              </Link>
              {facility.isRectificationSite ? <RectificationBadge /> : null}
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
