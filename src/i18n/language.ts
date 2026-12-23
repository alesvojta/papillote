export const LANGUAGES = { en: 'English', cs: 'Čeština' }
export type Language = keyof typeof LANGUAGES

/** The player's own choice first, then the browser's language; anything but Czech means English. */
export function pickLanguage(chosen: string | null, browser: string | undefined): Language {
  if (chosen === 'en' || chosen === 'cs') return chosen
  return /^cs\b/i.test(browser ?? '') ? 'cs' : 'en'
}
