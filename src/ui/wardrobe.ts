/** Dressing the player character during a break: hats to buy or already earned, and the rest of the look for free. */
import { HAT_IDS, HATS, type HatId } from '../game/content'
import { buyHat, canBuyHat, showsHat, venueOf, wearHat, type Look, type LookPart, type Save } from '../game/save'
import { t } from '../i18n'
import { capArt, LOOKS, playerArt } from './art'
import { img } from './dom'
import { money } from './money'
import type { Page } from './shop'

/** One row of choices for each part of the look. */
export const lookRows = (look: Look): string => (Object.keys(LOOKS) as LookPart[]).map(part => `<div class="choice"><span>${t.title[part]}</span>${LOOKS[part].map((c, i) => `
  <button class="${look[part] === i ? 'chosen' : ''} ${part === 'cut' ? 'word' : ''}" data-do="look" data-part="${part}" data-value="${i}"
    aria-label="${t.title[part]} ${i + 1}" style="${part === 'cut' ? '' : `background:${c}`}">${part === 'cut' ? t.title.cuts[i] : ''}</button>`).join('')}</div>`).join('')

/** Hats are paid from the purse of the venue where the player is. */
export function wardrobePage(s: Save): Page {
  const at = venueOf(s, s.venue)!, w = t.wardrobe
  const hat = (id: HatId | null) => {
    const owned = !id || s.hats.includes(id), worn = (s.look.hat ?? null) === id
    return `<div class="hat ${worn ? 'chosen' : ''}">${img(playerArt({ ...s.look, hat: id ?? undefined }))}<b>${w.hat[id ?? 'dotted']}</b>${owned
      ? `<button data-do="wear" data-hat="${id ?? ''}" aria-pressed="${worn}">${worn ? w.worn : w.wear}</button>`
      : `<button class="buy" data-do="buy" data-hat="${id}" ${canBuyHat(s, id, at) ? '' : 'disabled'}>${t.gramophone.buy} ${money(HATS[id]!)}</button>`}</div>`
  }
  return {
    id: 'wardrobe', title: w.title, icon: capArt(), offers: HAT_IDS.filter(h => canBuyHat(s, h, at)),
    html: `<p>${w.about}</p><div class="hats">${[null, ...HAT_IDS.filter(h => showsHat(s, h))].map(hat).join('')}</div><div class="looks">${lookRows(s.look)}</div>`,
    act({ dataset: d }) {
      const id = (d.hat || null) as HatId | null
      if (d.do === 'buy') return buyHat(s, id!, at) ? 'bought' : 'refused'
      if (d.do === 'look') s.look[d.part as LookPart] = Number(d.value)
      else if (!wearHat(s, id)) return 'refused'
      return 'changed'
    },
  }
}
