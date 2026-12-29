/** Fills a translated message's `{{name}}` placeholders; unknown names stay as they are. */
export function fillPlaceholders(text: string, vars: Record<string, string | number>): string {
  return text.replace(/{{\s*(\w+)\s*}}/g, (match, name: string) =>
    vars[name] === undefined ? match : String(vars[name]),
  );
}
