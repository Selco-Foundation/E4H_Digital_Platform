/**
 * A filter option's name and ticket count on one line: the name is cut with "…" when it is too long,
 * the count never is, so every status count stays readable without scrolling sideways.
 */
export function OptionText({ label, count }: { label: string; count?: number }) {
  return (
    <>
      <span className="min-w-0 truncate">{label}</span>
      {count ? <span className="shrink-0">({count})</span> : null}
    </>
  );
}

/** The option's full text, for its hover title. */
export function optionTitle(label: string, count?: number): string {
  return count ? `${label} (${count})` : label;
}
