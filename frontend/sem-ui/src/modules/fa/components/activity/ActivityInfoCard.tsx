import { translateOr, useTranslate } from "@/shared";
import { ClipboardListIcon, FormSectionCard, INFO_CARD, INFO_GRID, InfoItem } from "@/ui";
import type { ActivitySummary } from "../../utils/activity-report";
import { boundaryName } from "../../utils/facility-list";
import { codeLabel } from "../../utils/labels";
import { RectificationBadge } from "../RectificationBadge";

/** What an activity installed, where, and where its review stands. */
export function ActivityInfoCard({ summary }: { summary: ActivitySummary }) {
  const { t } = useTranslate();
  const translated = (value: string | undefined) => (value ? translateOr(t, value, value) : "-");
  const place = (code: string | undefined) => (code ? boundaryName(t, code) : "-");

  return (
    <FormSectionCard
      {...INFO_CARD}
      icon={ClipboardListIcon}
      title={translateOr(t, "FACILITY_DETAILS", "Facility Details")}
      action={summary.isRectification ? <RectificationBadge /> : null}
    >
      <dl className={INFO_GRID}>
        <InfoItem
          label={translateOr(t, "INSTALLATION_PLAN_NAME", "Installation Plan Name")}
          value={summary.planName || "-"}
        />
        <InfoItem label={translateOr(t, "CS_DISTRICT", "District")} value={place(summary.district)} />
        <InfoItem label={translateOr(t, "CS_BLOCK", "Block")} value={place(summary.block)} />
        <InfoItem
          label={translateOr(t, "CS_HEALTH_FACILITY_TYPE", "Facility Type")}
          value={translated(summary.facilityType)}
        />
        <InfoItem
          label={translateOr(t, "CS_STATUS", "Status")}
          value={summary.status ? codeLabel(t, "CS_", summary.status) : "-"}
        />
        <InfoItem label={translateOr(t, "PM_SYSTEM_TYPE", "System Type")} value={translated(summary.systemType)} />
        <InfoItem
          label={translateOr(t, "PM_SOLUTION_DESIGN_TYPE", "Solution Design Type")}
          value={translated(summary.designType)}
        />
        <InfoItem
          label={translateOr(t, "PM_SYSTEM_CAPACITY", "System Capacity")}
          value={summary.capacity ? `${summary.capacity} kWp` : "-"}
        />
      </dl>
    </FormSectionCard>
  );
}
