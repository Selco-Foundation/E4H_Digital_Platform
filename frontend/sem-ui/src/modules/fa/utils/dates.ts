function parts(value: number | string) {
  const date = new Date(value);
  return {
    day: String(date.getDate()).padStart(2, "0"),
    month: String(date.getMonth() + 1).padStart(2, "0"),
    year: date.getFullYear(),
  };
}

/** MM/DD/YYYY, or "" for no date. */
export function formatMonthFirst(value: number | string | undefined | null): string {
  if (!value) {
    return "";
  }
  const { day, month, year } = parts(value);
  return `${month}/${day}/${year}`;
}

/** DD/MM/YYYY, or "" for no date. */
export function formatDayFirst(value: number | string | undefined | null): string {
  if (!value) {
    return "";
  }
  const { day, month, year } = parts(value);
  return `${day}/${month}/${year}`;
}
