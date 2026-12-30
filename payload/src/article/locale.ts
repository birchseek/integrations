/** Payload's language for an article: the same, then the same without the region, then the default. */
export function matchLocale(
  wanted: string | null | undefined,
  localization: false | { localeCodes: string[] } | undefined,
): { locale?: never } {
  if (!wanted || !localization) return {};
  const full = wanted.toLowerCase();
  const language = full.split("-")[0];
  const codes = localization.localeCodes;
  const locale =
    codes.find((code) => code.toLowerCase() === full) ??
    codes.find((code) => code.toLowerCase() === language) ??
    codes.find((code) => code.toLowerCase().split("-")[0] === language);
  return locale ? { locale: locale as never } : {};
}
