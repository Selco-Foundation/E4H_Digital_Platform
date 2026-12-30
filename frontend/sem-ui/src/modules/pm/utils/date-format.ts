const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "05 January 2026": the form installation-ui's PM project list uses. */
export function formatEpochDdMonthYyyy(epoch?: number | null): string {
  if (!epoch) {
    return "-";
  }
  const date = new Date(epoch);
  return `${String(date.getDate()).padStart(2, "0")} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}
