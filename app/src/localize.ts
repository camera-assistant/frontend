import en from "./translations/en.json";

export type TranslationKey = keyof typeof en;

/**
 * Returns the text for a key, with each `{name}` in it replaced by the value of that name.
 */
export function localize(
  key: TranslationKey,
  values: Record<string, string | number> = {},
): string {
  return en[key].replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    String(values[name] ?? placeholder),
  );
}
