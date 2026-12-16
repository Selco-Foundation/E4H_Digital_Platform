import { translateOr, useTranslate } from "@/shared";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui";
import { useId } from "react";
import { useAssessedIssueOptions } from "../../hooks/use-assessed-issue-options";
import type { AssessedIssue } from "../../types/incident-details";
import type { AssessedIssueRule } from "../../utils/assessed-issue";
import { installationPreset } from "../../utils/raise-ticket";
import { SELECT_TRIGGER } from "../common/control-styles";
import { Field } from "../raise/StepCard";

interface AssessedIssueFieldProps {
  rule: AssessedIssueRule;
  /** The CRM's or the vendor's question above the dropdowns, already translated. */
  prompt: string;
  value: AssessedIssue;
  onChange: (value: AssessedIssue) => void;
}

const BLANK: AssessedIssue = { type: "", subType: "" };

/** Below the field, never over it, and scrolling past 288px, as Raise Ticket's dropdowns do. */
const DROPDOWN = { position: "popper", sideOffset: 4, className: "max-h-72" } as const;

/**
 * The optional assessed issue: Issue Type, then Issue Sub-Type. Changing the type clears the sub-type,
 * except Uninstall and Reinstall, which fill their one sub-type and lock it, as Raise Ticket does.
 * When the rule locks the type (RMS Device), only the sub-type can be picked, and the value takes the
 * locked type once it is.
 */
export function AssessedIssueField({ rule, prompt, value, onChange }: AssessedIssueFieldProps) {
  const { t } = useTranslate();
  const ids = useId();
  const type = rule.typeLocked ?? value.type;
  const options = useAssessedIssueOptions(type || undefined);
  const placeholder = options.isLoading
    ? translateOr(t, "CS_COMMON_LOADING", "Loading...")
    : translateOr(t, "IM_SELECT", "Select");
  const lockedLabel = rule.typeLocked
    ? (options.types.find((option) => option.value === rule.typeLocked)?.label ?? rule.typeLocked)
    : undefined;
  const preset = installationPreset(type);
  const presetLabel = preset
    ? (options.subTypes.find((option) => option.value === preset.observation)?.label ??
      translateOr(t, `SERVICEDEFS.${preset.observation.toUpperCase()}`, preset.observation))
    : undefined;

  return (
    <div role="group" aria-labelledby={`${ids}-title`} className="space-y-3">
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-3">
          <p id={`${ids}-title`} className="text-body-8 text-neutral-950">
            {translateOr(t, "IM_ASSESSED_ISSUE", "Assessed issue")}{" "}
            <span className="text-body-9 text-neutral-500">({translateOr(t, "IM_OPTIONAL", "optional")})</span>
          </p>
          {value.type || value.subType ? (
            <button type="button" className="text-body-12 text-primary-600 underline" onClick={() => onChange(BLANK)}>
              {translateOr(t, "IM_CLEAR", "Clear")}
            </button>
          ) : null}
        </div>
        <p className="text-body-12 text-neutral-500">{prompt}</p>
      </div>

      {/* Indented under the title, so both dropdowns read as part of this one optional answer. */}
      <div className="space-y-3 border-l-2 border-neutral-200 pl-3">
        <Field label={translateOr(t, "IM_ASSESSED_ISSUE_TYPE", "Issue Type")} htmlFor={`${ids}-type`}>
          {lockedLabel ? (
            <Select value={rule.typeLocked} disabled>
              <SelectTrigger id={`${ids}-type`} className={SELECT_TRIGGER}>
                <SelectValue>{lockedLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent />
            </Select>
          ) : (
            <Select
              value={value.type}
              onValueChange={(picked) =>
                onChange({ type: picked, subType: installationPreset(picked)?.observation ?? "" })
              }
            >
              <SelectTrigger id={`${ids}-type`} className={SELECT_TRIGGER}>
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
              <SelectContent {...DROPDOWN}>
                {options.types.map((option) => (
                  <SelectItem key={option.value} value={option.value} className="text-body-9">
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>

        <Field label={translateOr(t, "IM_ASSESSED_ISSUE_SUB_TYPE", "Issue Sub-Type")} htmlFor={`${ids}-sub-type`}>
          {preset ? (
            <Select value={preset.observation} disabled>
              <SelectTrigger id={`${ids}-sub-type`} className={SELECT_TRIGGER}>
                <SelectValue>{presetLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent />
            </Select>
          ) : (
            <Select
              value={value.subType}
              disabled={!type}
              onValueChange={(picked) => onChange({ type: rule.typeLocked ?? value.type, subType: picked })}
            >
              <SelectTrigger id={`${ids}-sub-type`} className={SELECT_TRIGGER}>
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
              <SelectContent {...DROPDOWN}>
                {options.subTypes.map((option) => (
                  <SelectItem key={option.value} value={option.value} className="text-body-9">
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      </div>
    </div>
  );
}
