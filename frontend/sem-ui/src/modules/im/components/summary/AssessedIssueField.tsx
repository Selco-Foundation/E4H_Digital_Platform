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

/** Radix Select reserves "" for "nothing picked", so the blank option carries this stand-in. */
const BLANK_OPTION = "__blank__";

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
  const loading = options.isLoading ? translateOr(t, "CS_COMMON_LOADING", "Loading...") : undefined;
  const typePlaceholder = loading ?? translateOr(t, "IM_SELECT_ISSUE_TYPE", "Select issue type");
  const subTypePlaceholder = loading ?? translateOr(t, "IM_SELECT_ISSUE_SUB_TYPE", "Select issue sub-type");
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
        <div>
          <p id={`${ids}-title`} className="text-body-8 text-neutral-950">
            {translateOr(t, "IM_ASSESSED_ISSUE", "Assessed issue")}{" "}
            <span className="text-body-9 text-neutral-500">({translateOr(t, "IM_OPTIONAL", "optional")})</span>
          </p>
        </div>
        <p className="text-body-12 text-neutral-500">{prompt}</p>
      </div>

      <div className="space-y-3">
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
                onChange(
                  picked === BLANK_OPTION
                    ? { type: "", subType: "" }
                    : { type: picked, subType: installationPreset(picked)?.observation ?? "" },
                )
              }
            >
              <SelectTrigger id={`${ids}-type`} className={SELECT_TRIGGER}>
                <SelectValue placeholder={typePlaceholder} />
              </SelectTrigger>
              <SelectContent {...DROPDOWN}>
                <SelectItem value={BLANK_OPTION} className="text-body-9 text-neutral-500">
                  {typePlaceholder}
                </SelectItem>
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
              onValueChange={(picked) =>
                onChange({ type: rule.typeLocked ?? value.type, subType: picked === BLANK_OPTION ? "" : picked })
              }
            >
              <SelectTrigger id={`${ids}-sub-type`} className={SELECT_TRIGGER}>
                <SelectValue placeholder={subTypePlaceholder} />
              </SelectTrigger>
              <SelectContent {...DROPDOWN}>
                <SelectItem value={BLANK_OPTION} className="text-body-9 text-neutral-500">
                  {subTypePlaceholder}
                </SelectItem>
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
