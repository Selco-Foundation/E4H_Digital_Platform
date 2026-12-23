import { translateOr, useTranslate, type ReviewFacility } from "@/shared";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Checkbox } from "@/ui/components/ui/checkbox";
import { CHECKBOX_CLASS } from "./checkbox-class";
import { FacilityStatusPill } from "./facility-status-pill";
import type { FacilityListProps } from "./facility-table";
import { RectificationBadge } from "./rectification-badge";

interface CardField {
  key: string;
  label: string;
  value: ReactNode;
  /** A chip beside its label sits 8px away; plain text 4px. */
  isChip?: boolean;
}

/**
 * Phone-width facility list: one card per installation with the table's fields as "Label: value"
 * lines, styled as the mobile design's card. The facility name's link covers the whole card, so a
 * tap anywhere opens `rowPath`; a checkbox sits above that link so ticking it doesn't navigate.
 */
export function FacilityCardList({ facilities, rowPath, showActivityType = false, selection }: FacilityListProps) {
  const { t } = useTranslate();
  const hasSelectable = selection ? facilities.some(selection.isSelectable) : false;
  const boundaryLabel = (code: string | undefined) => (code ? translateOr(t, `Boundary_${code}`, code) : "-");
  const selectAllLabel = translateOr(t, "QC_SELECT_ALL_FACILITIES", "Select all");

  const fieldsFor = (facility: ReviewFacility): CardField[] => [
    ...(showActivityType
      ? [
          {
            key: "activity",
            label: translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type"),
            // Backend free text: shown as it is.
            value: facility.activityType || "-",
          },
        ]
      : []),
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
      {selection ? (
        <label className="flex items-center gap-2 px-3 text-body-12 text-neutral-950">
          <Checkbox
            checked={selection.allSelected}
            onCheckedChange={(checked) => selection.onToggleAll(checked === true)}
            // Nothing on this page to act on: "all" would act on cards the user can't see.
            disabled={!hasSelectable}
            aria-label={selectAllLabel}
            className={CHECKBOX_CLASS}
          />
          <span className={hasSelectable ? undefined : "text-neutral-400"}>{selectAllLabel}</span>
        </label>
      ) : null}
      <ul className="flex flex-col gap-4">
        {facilities.map((facility) => (
          <li
            key={facility.id}
            className="relative flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
          >
            <div className="flex min-w-0 items-center gap-2">
              {selection?.isSelectable(facility) ? (
                <Checkbox
                  checked={selection.allSelected || selection.selectedIds.includes(facility.id)}
                  onCheckedChange={(checked) => selection.onToggleOne(facility.id, checked === true)}
                  aria-label={facility.facilityName}
                  className={`${CHECKBOX_CLASS} relative z-10`}
                />
              ) : null}
              <Link
                to={rowPath(facility)}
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
