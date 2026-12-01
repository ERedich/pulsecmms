export function textIncludes(haystack: string, needle: string): boolean {
  if (!needle.trim()) return true;
  return haystack.toLocaleLowerCase("de").includes(needle.toLocaleLowerCase("de"));
}

export function matchesAnyField(
  fields: Array<string | null | undefined>,
  query: string,
): boolean {
  if (!query.trim()) return true;
  return fields.some((field) => textIncludes(field ?? "", query));
}

export function displayOptional(value: string | null | undefined): string {
  return value && value.length > 0 ? value : "—";
}
