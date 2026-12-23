/** Fills `{{name}}` placeholders in a translated message. */
export function fillPlaceholders(template: string, values: Record<string, string>): string {
  return template.replace(/{{\s*(\w+)\s*}}/g, (match, name: string) => values[name] ?? match);
}
