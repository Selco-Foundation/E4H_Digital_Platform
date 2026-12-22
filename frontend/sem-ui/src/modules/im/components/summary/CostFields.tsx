import { translateOr, useTranslate } from "@/shared";
import { Input, cn } from "@/ui";
import { MAX_TOTAL_COST, TOTAL_COST_TOO_HIGH, costTotal, parseCost } from "../../utils/ticket-actions";
import { Field } from "../raise/StepCard";

export interface Costs {
  componentCost: string;
  transportCost: string;
}

interface CostFieldsProps {
  value: Costs;
  onChange: (value: Costs) => void;
  /** Prefix for the inputs' ids, so their labels point at them. */
  idPrefix: string;
}

const COST_INPUT = "h-9 bg-neutral-25 text-body-9";
// Past 15 digits a number loses precision (Number.MAX_SAFE_INTEGER has 16), and parseCost would then call it invalid.
const MAX_COST_DIGITS = 15;

/**
 * Component and transport cost in whole rupees, with their read-only total. validateAction keeps Submit off
 * until both are valid; here a box holding something it doesn't take (88.5, 0, -5) says so in red under it,
 * and the total shows "-" until both are valid, and says so in red when it is over ₹1 crore.
 */
export function CostFields({ value, onChange, idPrefix }: CostFieldsProps) {
  const { t } = useTranslate();
  const total = costTotal(value.componentCost, value.transportCost);
  const totalTooHigh = total !== undefined && total > MAX_TOTAL_COST;

  const costInput = (field: keyof Costs, label: string) => {
    const invalid = value[field].trim() !== "" && parseCost(value[field]) === undefined;
    return (
      <Field
        label={label}
        required
        htmlFor={`${idPrefix}-${field}`}
        error={invalid ? translateOr(t, "IM_COST_INVALID", "Enter a whole rupee amount greater than 0") : undefined}
      >
        <Input
          id={`${idPrefix}-${field}`}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={value[field]}
          onChange={(event) => {
            const next = event.target.value;
            if (next.replace(/\D/g, "").length > MAX_COST_DIGITS) return;
            onChange({ ...value, [field]: next });
          }}
          onWheel={(event) => event.currentTarget.blur()}
          aria-invalid={invalid || undefined}
          placeholder={translateOr(t, "IM_ENTER_AMOUNT", "Enter amount")}
          className={COST_INPUT}
        />
      </Field>
    );
  };

  return (
    <>
      {costInput("componentCost", translateOr(t, "IM_COMPONENT_COST", "Component cost (₹)"))}
      {costInput("transportCost", translateOr(t, "IM_TRANSPORT_COST", "Transport cost (₹)"))}
      <Field
        label={translateOr(t, "IM_TOTAL_COST", "Total cost (₹)")}
        htmlFor={`${idPrefix}-total`}
        error={totalTooHigh ? translateOr(t, TOTAL_COST_TOO_HIGH.key, TOTAL_COST_TOO_HIGH.fallback) : undefined}
      >
        <Input
          id={`${idPrefix}-total`}
          readOnly
          tabIndex={-1}
          value={String(total ?? "-")}
          aria-invalid={totalTooHigh || undefined}
          className={cn(COST_INPUT, "text-neutral-500")}
        />
      </Field>
    </>
  );
}
