import { INBOX_STATUS_GROUPS } from "../constants/inbox";
import type { InboxStatusMapEntry } from "../types/inbox";

export interface InboxStatusOption {
  code: string;
  /** Workflow statuses this option filters on. */
  statuses: readonly string[];
  count: number;
  /** Set for a group with its own name; otherwise the label is the status's CS_COMMON_ one. */
  label?: { key: string; fallback: string };
}

/**
 * The Status filter's options: the fixed groups first, then any other status the inbox reported
 * a count for, each with its ticket count (as micro-ui's inbox Status filter shows them).
 */
export function buildInboxStatusOptions(
  statusArray: InboxStatusMapEntry[] | undefined,
): InboxStatusOption[] {
  const counts = new Map((statusArray ?? []).map((entry) => [entry.statusid, entry.count ?? 0]));
  const grouped = new Set(INBOX_STATUS_GROUPS.flatMap((group) => group.statuses));

  const groupOptions = INBOX_STATUS_GROUPS.map((group) => ({
    code: group.code,
    statuses: group.statuses,
    count: group.statuses.reduce((sum, status) => sum + (counts.get(status) ?? 0), 0),
    ...(group.label ? { label: group.label } : {}),
  }));
  const otherOptions = [...counts.entries()]
    .filter(([status]) => status && !grouped.has(status))
    .map(([status, count]) => ({ code: status, statuses: [status], count }));

  return [...groupOptions, ...otherOptions];
}

/** Options whose statuses are all in the current filter. */
export function selectedStatusOptionCodes(
  options: InboxStatusOption[],
  selectedStatuses: readonly string[],
): string[] {
  const selected = new Set(selectedStatuses);
  return options
    .filter((option) => option.statuses.every((status) => selected.has(status)))
    .map((option) => option.code);
}

/** The workflow statuses to filter on for the picked options. */
export function statusesForOptionCodes(
  options: InboxStatusOption[],
  codes: readonly string[],
): string[] {
  const picked = new Set(codes);
  return options.filter((option) => picked.has(option.code)).flatMap((option) => option.statuses);
}
