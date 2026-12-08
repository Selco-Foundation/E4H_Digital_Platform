/** "30-09-2026": the day-month-year form the Ticket Summary uses. */
export function formatEpochDdMmYyyy(epoch?: number): string {
  if (!epoch) {
    return "-";
  }
  const date = new Date(epoch);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
}

export function formatEpochToDate(epoch?: number): string {
  if (!epoch) {
    return "-";
  }
  return new Date(epoch).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
