import type { InstallationImageCriterion } from "../../types/facility-review";

/** One raw `common-masters.InstallationImages[].InstallationImage[]` entry. */
export interface InstallationImageMasterEntry {
  code?: string;
  short_title?: string;
  description?: string;
  required_count?: number;
  system_types?: Array<{ code?: string; order?: number | string }>;
}

const normalize = (value: unknown) => String(value ?? "").trim().toUpperCase();

/**
 * The installation images asked for an installation's system type, in that type's order. An image
 * with no entry for the type isn't asked for it.
 */
export function criteriaForSystemType(
  entries: InstallationImageMasterEntry[],
  systemType: string | undefined,
): InstallationImageCriterion[] {
  const selected = normalize(systemType);
  if (!selected) {
    return [];
  }

  return entries
    .flatMap((entry) => {
      const config = entry.system_types?.find((systemTypeConfig) => normalize(systemTypeConfig.code) === selected);
      if (!config || !entry.code) {
        return [];
      }
      return [
        {
          order: Number(config.order),
          criterion: {
            code: entry.code,
            shortTitle: entry.short_title ?? entry.code,
            description: entry.description,
            requiredCount: entry.required_count,
          },
        },
      ];
    })
    .sort((left, right) => left.order - right.order)
    .map(({ criterion }) => criterion);
}
