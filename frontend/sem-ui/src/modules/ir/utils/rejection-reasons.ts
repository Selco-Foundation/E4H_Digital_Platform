import type { RejectionReasonOption, SectionRejectionReasons } from "../types/facility-review";

/** "Other" needs a comment to say what the other reason is. */
export function isOtherReason(value: { code?: string; name?: string } | string | undefined): boolean {
  const values = typeof value === "string" ? [value] : [value?.code, value?.name];
  return values.some((text) => ["other", "others"].includes(String(text ?? "").trim().toLowerCase()));
}

/** Alphabetical, with "Other" last. */
export function sortReasonOptions(options: RejectionReasonOption[]): RejectionReasonOption[] {
  return [...options].sort((left, right) => {
    const leftOther = isOtherReason(left);
    const rightOther = isOtherReason(right);
    if (leftOther !== rightOther) return leftOther ? 1 : -1;
    return left.name.localeCompare(right.name);
  });
}

/** A section's reasons can't repeat: the reasons already given are left out, except the one being edited. */
export function availableReasonOptions(
  options: RejectionReasonOption[],
  usedReasons: string[],
  editingReason?: string,
): RejectionReasonOption[] {
  return options.filter((option) => option.name === editingReason || !usedReasons.includes(option.name));
}

export function hasAnyRejectionReason(reasons: SectionRejectionReasons): boolean {
  return Object.values(reasons).some((entries) => entries.length > 0);
}

/**
 * The reasons as the workflow's transaction comments, as installation-ui sends them: one per
 * reason, a JSON `{ reason, comment, sectionLabel }`, tagged with its section.
 */
export function toRejectionComments(
  reasons: SectionRejectionReasons,
  sectionLabels: Record<string, string>,
): Array<{ commentMessage: string; assetType: string }> {
  return Object.entries(reasons).flatMap(([section, entries]) =>
    entries.map((entry) => ({
      commentMessage: JSON.stringify({
        reason: entry.reason,
        comment: entry.comment,
        sectionLabel: sectionLabels[section] ?? section,
      }),
      assetType: section.toUpperCase(),
    })),
  );
}

/** Fills `{{name}}` placeholders in a translated message. */
export function fillPlaceholders(template: string, values: Record<string, string>): string {
  return template.replace(/{{\s*(\w+)\s*}}/g, (match, name: string) => values[name] ?? match);
}
