/** The gramophone: records, samples and the sound switches. */
import { RECORD_IDS, RECORDS, type RecordId } from '../game/content'
import { buyRecord, chooseRecord, offersRecord, venueOf, type Save, type VenueSave } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import { audioIcon, gramophoneArt, recordArt } from './art'
import { img } from './dom'
import { money } from './money'
import type { Page } from './shop'
import { isMuted, sound, toggleMute, type Channel } from './sound'

export const gramophoneButton = () =>
  `<button class="me" data-do="gramophone" title="${t.gramophone.title}" aria-label="${t.gramophone.title}">${img(gramophoneArt())}</button>`

/** The records and switches. `at` is the venue whose gramophone this is and whose purse pays. */
function recordsAndSwitches(s: Save, at: VenueSave, close = ''): string {
  const silent = isMuted('music'), mixing = at.gramophone === 'mix', canMix = s.records.length > 1
  const shown = RECORD_IDS.filter(r => s.records.includes(r) || offersRecord(s, r))
  const card = (r: RecordId) => {
    const price = RECORDS[r].price ?? 0, owned = s.records.includes(r), sampling = music.sampling === r, chosen = at.gramophone === r
    const spinning = !silent && (music.sampling ? sampling : at.playing === r)
    return `<div class="record ${owned ? '' : 'new'} ${chosen ? 'chosen' : ''}">${img(recordArt(r), spinning ? 'spin' : '')}
      <b>${t.record[r][0]}</b><small>${t.record[r][1]}</small><div>${owned
        ? `<button data-do="play" data-record="${r}" aria-pressed="${chosen}">${chosen ? t.gramophone.chosen : t.gramophone.choose}</button>`
        : `<button data-do="sample" data-record="${r}" ${silent ? 'disabled' : ''}>${sampling ? t.gramophone.stopSample : t.gramophone.sample}</button>
          <button class="buy" data-do="record" data-record="${r}" ${at.coins < price ? 'disabled' : ''}>${t.gramophone.buy} ${money(price)}</button>`}</div></div>`
  }
  // Up to nine records fit in three columns, all twelve only in four.
  return `<div class="records ${shown.length > 9 ? 'packed' : ''}">${shown.map(card).join('')}</div>
    <div class="switches"><button data-do="play" data-record="mix" aria-pressed="${mixing}" ${canMix ? '' : 'disabled'}>${canMix ? t.gramophone.mix : t.gramophone.mixLocked}</button>
      ${(['music', 'effects'] as const).map(c => `<button class="${isMuted(c) ? 'off' : ''}" data-do="mute" data-channel="${c}">${audioIcon(c)}${t.audio[c][isMuted(c) ? 'off' : 'on']}</button>`).join('')}${close}</div>`
}

/** The gramophone as a tab of the shop. */
export function gramophonePage(s: Save, redraw: () => void): Page {
  const at = venueOf(s, s.venue)!, many = RECORD_IDS.filter(r => offersRecord(s, r)).length > 3
  return {
    id: 'gramophone', title: t.gramophone.title, icon: gramophoneArt(), offers: [],
    html: `<div class="${many ? 'many' : ''}">${recordsAndSwitches(s, at)}</div>`,
    act({ dataset: d }) {
      if (gramophoneSwitch(d, redraw)) return 'shown'
      const ok = d.do === 'record' ? buyRecord(s, d.record as RecordId, at) : chooseRecord(s, d.record as RecordId | 'mix', at)
      if (!ok) return 'refused'
      music.play(at.playing, 'break')
      return d.do === 'record' ? 'bought' : 'changed'
    },
  }
}

/** A card of its own, for the game for two, which has nothing else to put in a shop and all the records for free. */
export const gramophoneCard = (s: Save): string => `<div class="overlay" data-do="gramophone"><div class="card gramophone many">
  <h2>${img(gramophoneArt())}${t.gramophone.title}</h2>
  ${recordsAndSwitches(s, s, `<button class="big" data-do="gramophone">${t.gramophone.close}</button>`)}</div></div>`

/** Handles what changes nothing in the saved game: samples and muting. Returns whether the click was one of those. */
export function gramophoneSwitch(d: DOMStringMap, redraw: () => void): boolean {
  if (d.do === 'sample') {
    const id = d.record as RecordId
    if (music.sampling === id) music.stopSample()
    else music.sample(id, redraw)
  } else if (d.do === 'mute') {
    toggleMute(d.channel as Channel)
    sound.tap()
  } else return false
  redraw()
  return true
}
