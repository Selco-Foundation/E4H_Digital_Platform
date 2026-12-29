import { translateOr, useTranslate } from "@/shared";
import { FormSectionCard, INFO_CARD } from "@/ui";

interface OnmReadyCardProps {
  isOnmReady: boolean;
  onChange: (isOnmReady: boolean) => void;
}

/** Whether every facility in the upload is ready for operation and maintenance. */
export function OnmReadyCard({ isOnmReady, onChange }: OnmReadyCardProps) {
  const { t } = useTranslate();
  const yes = translateOr(t, "TL_COMMON_YES", "Yes");
  const no = translateOr(t, "TL_COMMON_NO", "No");
  const title = translateOr(t, "FACILITY_BULK_ADD_SELECT_ONM_STATE", "Are the facilities O&M ready?");

  return (
    <FormSectionCard {...INFO_CARD} title={title}>
      <div role="radiogroup" aria-label={title} className="flex gap-6">
        {[true, false].map((value) => (
          <label key={String(value)} className="flex cursor-pointer items-center gap-2 text-body-9 text-neutral-950">
            <input
              type="radio"
              name="fa-onm-ready"
              className="sem-radio"
              checked={isOnmReady === value}
              onChange={() => onChange(value)}
            />
            {value ? yes : no}
          </label>
        ))}
      </div>
      <p className="mt-4 rounded-lg border border-warning-100 bg-warning px-4 py-3 text-body-9 text-warning-foreground">
        {translateOr(
          t,
          "FACILITY_BULK_ADD_SELECT_ONM_STATE_WARNING",
          "All facilities in the uploaded file will be marked as O&M ready:",
        )}{" "}
        {isOnmReady ? yes : no}
      </p>
    </FormSectionCard>
  );
}
