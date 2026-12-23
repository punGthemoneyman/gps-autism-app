export const APP_LANGUAGES = [
  { code: "en", label: "English", nativeName: "English" },
  { code: "es", label: "Spanish", nativeName: "Español" },
  { code: "zh-CN", label: "Chinese (Simplified)", nativeName: "中文（简体）" },
  { code: "tl", label: "Tagalog / Filipino", nativeName: "Filipino" },
  { code: "vi", label: "Vietnamese", nativeName: "Tiếng Việt" },
  { code: "ar", label: "Arabic", nativeName: "العربية" },
  { code: "fr", label: "French", nativeName: "Français" },
  { code: "ko", label: "Korean", nativeName: "한국어" },
  { code: "ru", label: "Russian", nativeName: "Русский" },
  { code: "de", label: "German", nativeName: "Deutsch" },
] as const;

export type AppLanguage = (typeof APP_LANGUAGES)[number]["code"];
export const appLanguageCodes = APP_LANGUAGES.map(({ code }) => code) as [AppLanguage, ...AppLanguage[]];
export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === "string" && APP_LANGUAGES.some(({ code }) => code === value);
}
