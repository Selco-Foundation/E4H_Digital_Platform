import { translateOr, useTranslate } from "@/shared";
import { FormSectionCard, HistoryIcon, INFO_CARD, Timeline } from "@/ui";
import type { AuditStep } from "../../utils/activity-report";
import { codeLabel } from "../../utils/labels";

/** An activity's review history, newest first, with the reasons a reviewer gave at each step. */
export function AuditTrailCard({ steps }: { steps: AuditStep[] }) {
  const { t } = useTranslate();
  return (
    <FormSectionCard
      {...INFO_CARD}
      icon={HistoryIcon}
      title={translateOr(t, "QC_INSTALLATION_AUDIT_TRAIL", "Audit Trail")}
    >
      <Timeline
        steps={steps.map((step) => ({ ...step, title: codeLabel(t, "CS_", step.status) }))}
        renderDetails={(step) => <AuditReasons reasons={step.reasons} />}
      />
    </FormSectionCard>
  );
}

function AuditReasons({ reasons }: Pick<AuditStep, "reasons">) {
  const { t } = useTranslate();
  if (!reasons.length) {
    return <p className="text-body-9 text-neutral-500">-</p>;
  }
  return (
    <div className="space-y-4">
      {reasons.map(({ assetType, items }) => (
        <section key={assetType}>
          <h4 className="text-body-10 text-neutral-950">{codeLabel(t, "QC_INSTALLATION_", assetType)}</h4>
          <dl className="mt-2 space-y-2 text-body-9">
            {items.map((item, index) => (
              <div key={index} className="grid gap-x-4 sm:grid-cols-2">
                <dt className="wrap-anywhere text-neutral-950">{item.reason}</dt>
                <dd className="wrap-anywhere text-neutral-600">{item.comment}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
