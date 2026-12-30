import { translateOr, useTranslate, type AuditCheckpoint, type ReviewFacilityDetails } from "@/shared";
import { AuditTrailTimeline, type AuditTrailCheckpoint } from "./audit-trail-timeline";
import { ReviewInfoCard } from "./review-info-card";
import { RectificationBadge } from "./rectification-badge";

interface FacilityReviewInfoCardProps {
  facility: ReviewFacilityDetails;
  /** The plan name's label, as the module calls its plans. */
  planNameLabel?: string;
}

/** The installation's facts, as installation-ui's QC info card lists them. */
export function FacilityReviewInfoCard({ facility, planNameLabel }: FacilityReviewInfoCardProps) {
  const { t } = useTranslate();
  const boundary = (code: string | undefined) => (code ? translateOr(t, `Boundary_${code}`, code) : "-");
  // System and design types are MDMS codes with labels; the capacity is a number.
  const code = (value: string | undefined) => (value ? translateOr(t, value, value) : "-");

  return (
    <ReviewInfoCard
      highlighted={facility.isRectificationSite}
      badge={facility.isRectificationSite ? <RectificationBadge /> : undefined}
      items={[
        {
          label: planNameLabel ?? translateOr(t, "INSTALLATION_PLAN_NAME", "Installation Plan Name"),
          value: facility.fieldPlanName || "-",
        },
        { label: translateOr(t, "CS_DISTRICT", "District"), value: boundary(facility.district) },
        { label: translateOr(t, "CS_BLOCK", "Block"), value: boundary(facility.block) },
        { label: translateOr(t, "CS_HEALTH_FACILITY_TYPE", "Health Facility Type"), value: facility.facilityType || "-" },
        {
          label: translateOr(t, "CS_STATUS", "Status"),
          value: facility.status ? translateOr(t, `CS_${facility.status}`, facility.status) : "-",
        },
        { label: translateOr(t, "PM_SYSTEM_TYPE", "System Type"), value: code(facility.systemType) },
        { label: translateOr(t, "PM_SOLUTION_DESIGN_TYPE", "Solution Design Type"), value: code(facility.solarSolutionDesignType) },
        {
          label: translateOr(t, "PM_SYSTEM_CAPACITY", "System Capacity"),
          value: facility.totalSystemCapacity ? `${facility.totalSystemCapacity} kWp` : "-",
        },
      ]}
    />
  );
}

/** The audit trail's checkpoints: each status with the reasons given, by section. */
export function toAuditTrailCheckpoints(
  auditTrail: AuditCheckpoint[],
  t: (key: string) => string,
): AuditTrailCheckpoint[] {
  return auditTrail.map((checkpoint) => ({
    id: checkpoint.id,
    label: checkpoint.status
      ? translateOr(t, `CS_${checkpoint.status.toUpperCase()}`, checkpoint.status)
      : "-",
    date: checkpoint.date,
    rejected: checkpoint.sections.length > 0,
    sections: checkpoint.sections.map((section) => ({
      id: section.section,
      label: section.sectionLabel ?? translateOr(t, `QC_INSTALLATION_${section.section}`, section.section),
      reasons: section.reasons,
    })),
  }));
}

export function FacilityAuditTrail({ auditTrail }: { auditTrail: AuditCheckpoint[] }) {
  const { t } = useTranslate();
  return (
    <AuditTrailTimeline
      title={translateOr(t, "QC_INSTALLATION_AUDIT_TRAIL", "Audit Trail")}
      checkpoints={toAuditTrailCheckpoints(auditTrail, t)}
    />
  );
}
