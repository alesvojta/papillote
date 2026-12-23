import { cs } from './cs'
import { en, type Dictionary } from './en'
import { pickLanguage, type Language } from './language'

const KEY = 'undercooked.language'
const dictionaries: Record<Language, Dictionary> = { en, cs }

export let language = pickLanguage(localStorage.getItem(KEY), navigator.language)
/** All texts in the current language. Read it while drawing; a stored copy would keep the old language. */
export let t = dictionaries[language]
document.documentElement.lang = language

/** Whoever switches must draw the screen again. */
export function setLanguage(next: Language) {
  localStorage.setItem(KEY, next)
  language = next
  t = dictionaries[next]
  document.documentElement.lang = next
}
