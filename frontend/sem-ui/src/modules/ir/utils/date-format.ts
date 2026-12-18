/** "11/30/2026": the month/day/year form installation-ui's QC lists use. */
export function formatEpochMmDdYyyy(epoch?: number): string {
  if (!epoch) {
    return "-";
  }
  const date = new Date(epoch);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())}/${date.getFullYear()}`;
}

/** "30/11/2026": the day/month/year form installation-ui's QC audit trail uses. */
export function formatEpochDdMmYyyy(epoch?: number): string {
  if (!epoch) {
    return "-";
  }
  const date = new Date(epoch);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}
