/** The settings: language and volume. They belong to this browser, not to a saved game. */
import { version } from '../../package.json'
import type { Venue } from '../game/save'
import { language, setLanguage, t } from '../i18n'
import { LANGUAGES, type Language } from '../i18n/language'
import { music } from '../music/player'
import { audioIcon } from './art'
import { openCard } from './dialog'
import { openHow } from './howTo'
import { setVolume, sound, unlock, volumeOf, type Channel } from './sound'

const GEAR = `<svg viewBox="-12 -12 24 24" width="30" height="30" fill="currentColor"><path fill-rule="evenodd" d="${
  Array.from({ length: 8 }, (_, i) => [[-14, 7.6], [-9, 10.8], [9, 10.8], [14, 7.6]].map(([turn, far], k) => {
    const a = (i * 45 + turn) * Math.PI / 180
    return `${i || k ? 'L' : 'M'}${(Math.sin(a) * far).toFixed(2)} ${(-Math.cos(a) * far).toFixed(2)}`
  }).join('')).join('')}ZM-3.6 0a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0Z"/></svg>`
/** A round button with a gear. The screen opens the settings on `data-do="settings"`. */
export const settingsButton = () => `<button class="gear" data-do="settings" title="${t.settings.title}" aria-label="${t.settings.title}">${GEAR}</button>`

let close: (() => void) | null = null
/** The screen behind is gone or the game goes on. */
export const closeSettings = () => close?.()

/**
 * Opens above everything. The screen behind draws itself again in `onLanguage`; one that cannot
 * leaves it out, and the language is not offered there. `venue` offers its instructions.
 */
export function openSettings({ venue, onLanguage, onClose }: { venue?: Venue; onLanguage?: () => void; onClose?: () => void }) {
  closeSettings()
  const w = () => t.settings
  const slider = (c: Channel) => `<label>${audioIcon(c)}<span>${w()[c]}</span><input type="range" min="0" max="100" step="5" value="${Math.round(volumeOf(c) * 100)}" data-channel="${c}"><output></output></label>`
  const html = () => `<h2>${w().title}</h2>
    ${onLanguage ? `<div class="setting" role="group" aria-label="${w().language}"><span>${w().language}</span>${Object.entries(LANGUAGES).map(([id, name]) =>
      `<button data-language="${id}" lang="${id}" aria-pressed="${id === language}">${name}</button>`).join('')}</div>` : ''}
    ${slider('music')}${slider('effects')}<div class="actions">${venue ? `<button data-how>${t.title.howTitle}</button>` : ''}<button class="big" data-close>${w().done}</button></div><p class="version">${w().version} ${version}</p>`
  const stage = document.getElementById('stage')!
  let closeHow: (() => void) | null = null
  close = openCard(stage, 'settings', `<div class="content">${html()}</div>`, button => {
    if (venue && button.dataset.how !== undefined) {
      sound.page()
      closeHow = openHow(stage, venue, t.title.gotIt, () => { sound.page(); closeHow?.() }, () => { closeHow = null })
      return
    }
    const next = button.dataset.language as Language
    if (!next || next === language) return
    setLanguage(next)
    sound.tap()
    onLanguage?.()
    content.innerHTML = html()
    showNumbers()
    content.querySelector<HTMLElement>(`[data-language=${next}]`)!.focus()
  }, () => {
    close = null
    closeHow?.()
    music.preview(false)
    onClose?.()
  })
  const content = stage.querySelector<HTMLElement>('.settings .content')!
  const showNumbers = () => content.querySelectorAll('input').forEach(i => {
    i.style.setProperty('--at', `${i.value}%`)
    i.nextElementSibling!.textContent = `${i.value} %`
  })
  content.addEventListener('input', e => {
    const input = e.target as HTMLInputElement, channel = input.dataset.channel as Channel
    unlock()
    setVolume(channel, Number(input.value) / 100)
    // Heard while it changes, even on a screen that is quiet otherwise.
    if (channel === 'music') music.preview(true)
    showNumbers()
  })
  // Once the slider is let go, a sample of the new loudness.
  content.addEventListener('change', e => { if ((e.target as HTMLElement).dataset.channel === 'effects') sound.cooked() })
  showNumbers()
}
