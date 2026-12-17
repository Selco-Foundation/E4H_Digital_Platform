// The truthy values field-planner and ingestion accept for rectificationSite.
const TRUTHY_FLAG_VALUES = ["true", "yes", "1"];

function isTruthyFlag(value: unknown): boolean {
  return value === true || TRUTHY_FLAG_VALUES.includes(String(value ?? "").trim().toLowerCase());
}

/**
 * Whether an installation is a rectification site. Accepts both shapes the backend sends the flag in:
 * an activity facility's flat `{ rectificationSite: true }` (set at scheduling) and a field plan
 * facility's `{ fields: [{ key: "rectificationSite", value: "Yes" }] }`.
 */
export function isRectificationSite(additionalDetails: Record<string, unknown> | null | undefined): boolean {
  if (!additionalDetails) {
    return false;
  }

  if (Object.prototype.hasOwnProperty.call(additionalDetails, "rectificationSite")) {
    return isTruthyFlag(additionalDetails.rectificationSite);
  }

  const fields = additionalDetails.fields;
  if (!Array.isArray(fields)) {
    return false;
  }
  const field = fields.find(
    (item): item is { key: string; value?: unknown } =>
      typeof item === "object" && item !== null && (item as { key?: unknown }).key === "rectificationSite",
  );
  return isTruthyFlag(field?.value);
}
