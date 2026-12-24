/** The gramophone in the break of any venue: records, samples and the sound switches. */
import { RECORD_IDS, RECORDS, type RecordId } from '../game/content'
import { offersRecord, type Bistro, type Save, type Sushi } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import { audioIcon, gramophoneArt, recordArt } from './art'
import { img } from './dom'
import { money } from './money'
import { isMuted, sound, toggleMute, type Channel } from './sound'

export const gramophoneButton = () =>
  `<button class="me" data-do="gramophone" title="${t.gramophone.title}" aria-label="${t.gramophone.title}">${img(gramophoneArt())}</button>`

/** `at` is the venue whose gramophone this is and whose purse pays. */
export function gramophoneCard(s: Save, at: Save | Bistro | Sushi): string {
  const silent = isMuted('music'), mixing = at.gramophone === 'mix', canMix = s.records.length > 1
  const shown = RECORD_IDS.filter(r => offersRecord(s, r))
  const card = (r: RecordId) => {
    const price = RECORDS[r].price ?? 0, owned = s.records.includes(r), sampling = music.sampling === r, chosen = at.gramophone === r
    const spinning = !silent && (music.sampling ? sampling : at.playing === r)
    return `<div class="record ${owned ? '' : 'new'} ${chosen ? 'chosen' : ''}">${img(recordArt(r), spinning ? 'spin' : '')}
      <b>${t.record[r][0]}</b><small>${t.record[r][1]}</small><div>${owned
        ? `<button data-do="play" data-record="${r}" aria-pressed="${chosen}">${chosen ? t.gramophone.chosen : t.gramophone.choose}</button>`
        : `<button data-do="sample" data-record="${r}" ${silent ? 'disabled' : ''}>${sampling ? t.gramophone.stopSample : t.gramophone.sample}</button>
          <button class="buy" data-do="record" data-record="${r}" ${at.coins < price ? 'disabled' : ''}>${t.gramophone.buy} ${money(price)}</button>`}</div></div>`
  }
  return `<div class="overlay" data-do="gramophone"><div class="card gramophone ${shown.length > 3 ? 'many' : ''} ${shown.length > 6 ? 'crowded' : ''}">
    <h2>${img(gramophoneArt())}${t.gramophone.title}</h2><div class="coins">${money(at.coins)}</div>
    <div class="records">${shown.map(card).join('')}</div>
    <div class="switches"><button data-do="play" data-record="mix" aria-pressed="${mixing}" ${canMix ? '' : 'disabled'}>${canMix ? t.gramophone.mix : t.gramophone.mixLocked}</button>
      ${(['music', 'effects'] as const).map(c => `<button class="${isMuted(c) ? 'off' : ''}" data-do="mute" data-channel="${c}">${audioIcon(c)}${t.audio[c][isMuted(c) ? 'off' : 'on']}</button>`).join('')}
      <button class="big" data-do="gramophone">${t.gramophone.close}</button></div></div></div>`
}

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
