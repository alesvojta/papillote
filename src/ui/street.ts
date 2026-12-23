/** The street with the player's venues: buying the house for sale and going from one venue to another. */
import { BISTRO_HOUSE, RECIPE_IDS } from '../game/content'
import { buyBistro, canBuyBistro, goTo, seesStreet, type Save, type Venue } from '../game/save'
import { t } from '../i18n'
import { playerArt, sprite, waiterArt } from './art'
import { ask, openCard } from './dialog'
import { img } from './dom'
import { amount, money } from './money'
import { sound } from './sound'

const houseArt = () => sprite('house', [
  ['M-34-4H34V44H-34Z', '#fbf3e2'], ['M-44 0L0-40L44 0Z', '#c9604b'], ['M-22 12H-2V44H-22Z', '#8a5a3c', 1], ['M8 10H26V28H8Z', '#ffd98a', 1],
])

/** The way to the street in the header of a break; nothing until there is something to see. */
export function streetButton(s: Save): string {
  if (!seesStreet(s)) return ''
  return `<button class="me staff" data-do="street" title="${t.street.title}" aria-label="${t.street.title}">${img(houseArt())}${canBuyBistro(s) ? '<i></i>' : ''}</button>`
}

/** Opens the street over a break. `onMove` follows once the player is in the other venue. */
export function openStreet(over: HTMLElement, s: Save, onMove: () => void) {
  const { bistro } = s, w = t.street
  const known = RECIPE_IDS.filter(r => s.recipes[r].owned).length
  const venue = (id: Venue, coins: number, shifts: number, facts: string) => `<div><span><b>${w[id]}</b><small>${bistro ? w.purse(money(coins), shifts) : facts}</small></span>
    ${s.venue === id ? `<em>${w.here}</em>` : `<button class="big" data-go="${id}">${w.go}</button>`}</div>`
  const close = openCard(over, 'street', `<h2>${w.title}</h2>${bistro ? '' : `<div class="coins">${money(s.coins)}</div>`}
    <div class="houses">${img(streetArt(!!bistro))}
      <div class="sign">${w.burgers}</div>${bistro
        ? `<div class="sign bistro-sign">${w.bistro}</div>${img(waiterArt(), 'rene')}`
        : `<div class="sale">${w.sale}<small>${money(BISTRO_HOUSE.price)}</small></div>`}
      ${img(playerArt(s.look), `pin ${s.venue}`)}</div>
    <div class="venues">${venue('burgers', s.coins, s.shifts, w.burgerFacts(s.shifts, known, RECIPE_IDS.length))}${bistro
      ? venue('bistro', bistro.coins, bistro.shifts, '')
      : `<div><span><b>${w.house}</b><small>${w.about}</small></span><button class="big" data-buy ${canBuyBistro(s) ? '' : 'disabled'}>${w.buy} ${money(BISTRO_HOUSE.price)}</button></div>`}</div>`,
  async button => {
    if (button.dataset.go) {
      if (!goTo(s, button.dataset.go as Venue)) return
      sound.page()
    } else {
      if (!await ask({ title: w.buyTitle, text: w.buyText(amount(BISTRO_HOUSE.price)), yes: w.buy }) || !buyBistro(s)) return
      sound.tierUp()
      // The second half of a double click must not land on something in the bistro's shop.
      await new Promise(done => setTimeout(done, 400))
    }
    close()
    onMove()
  })
}

const rect = (x: number, y: number, w: number, h: number, f: string, rx = 0, shadow = true) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${shadow ? ' filter="url(#s)"' : ''}/>`
const awning = (x: number, y: number, colour: string) =>
  `<g filter="url(#s)">${[0, 1, 2, 3, 4].map(i => `<path d="M${x + i * 34} ${y}h34v30a17 15 0 0 1-34 0Z" fill="${i % 2 ? '#fbf3e2' : colour}"/>`).join('')}</g>`

/** The evening street, 960 × 400. The names on the houses are laid over it as text. */
function streetArt(owned: boolean): string {
  const r = rect
  let b = r(0, 0, 960, 400, '#34466b', 0, false) + r(0, 150, 960, 250, '#6d5a7c', 0, false) + r(0, 235, 960, 170, '#b9766a', 0, false)
  for (const [x, y] of [[60, 40], [190, 24], [470, 50], [505, 120], [900, 34], [455, 18], [930, 110]]) b += `<circle cx="${x}" cy="${y}" r="2" fill="#fff6dc"/>`
  b += '<circle cx="482" cy="80" r="22" fill="#f6e6b4"/>'
  // Roofs far away, and the pavement
  b += '<path d="M0 330V230l50-40 50 40v-60h70v60l60-45 60 45V330ZM380 330V215l55-45 55 45v-30h60v40l50-35 50 35V330ZM860 330V210l60-45 50 45V330Z" fill="#5b4a66" opacity=".7"/>'
  b += r(-10, 340, 980, 70, '#a08b7a') + r(-10, 340, 980, 9, '#c9b59c', 0, false)
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 400" width="960" height="400"><filter id="s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="3.5" stdDeviation="2" flood-color="#2b1a10" flood-opacity=".38"/></filter>${b}${burgerHouse()}${bistroHouse(owned)}${lamp()}</svg>`)}`
}
function burgerHouse(): string {
  const r = rect
  return '<path d="M52 112L76 62H384L408 112Z" fill="#8a4a38" filter="url(#s)"/>' + r(70, 108, 320, 236, '#6f9488', 4) + r(96, 140, 268, 40, '#fbf3e2', 8)
    + r(94, 212, 168, 96, '#efdcb8', 6) + r(102, 220, 152, 80, '#ffd98a', 3, false) + r(175, 220, 6, 80, '#efdcb8', 0, false) + awning(92, 200, '#c9604b')
    + r(286, 214, 78, 130, '#8a4a38', 5) + r(296, 226, 58, 52, '#ffd98a', 4, false) + '<circle cx="352" cy="298" r="5" fill="#dfb04e"/>'
}
/** Dark and boarded up until the player buys it. */
function bistroHouse(owned: boolean): string {
  const r = rect, light = owned ? '#ffd98a' : '#2c3040', trim = owned ? '#dfb04e' : '#94836a'
  let b = '<path d="M552 96Q560 40 596 38H864Q900 40 908 96Z" fill="#4d5661" filter="url(#s)"/>'
  for (const x of [628, 796]) b += r(x - 4, 46, 46, 48, '#6a7480', 6) + r(x + 3, 53, 32, 36, light, 3, false)
  b += r(570, 92, 320, 252, owned ? '#7d3744' : '#75505a', 4) + r(562, 88, 336, 12, trim, 3) + r(596, 116, 268, 44, owned ? '#54232d' : '#5d434a', 8)
    + r(698, 196, 166, 112, trim, 6) + r(706, 204, 150, 96, light, 3, false) + r(778, 204, 6, 96, trim, 0, false)
    + r(598, 200, 78, 144, owned ? '#54232d' : '#4b3a40', 5) + r(608, 212, 58, 60, light, 4, false) + '<circle cx="609" cy="294" r="5" fill="#dfb04e"/>'
  if (owned) {
    b += awning(696, 186, '#54232d')
    for (const x of [584, 876]) b += `<circle cx="${x}" cy="186" r="30" fill="#ffd968" opacity=".25"/>` + r(x - 7, 174, 14, 22, '#ffe7a0', 4)
    return b + '<ellipse cx="742" cy="300" rx="28" ry="9" fill="#fbf3e2"/><ellipse cx="822" cy="300" rx="28" ry="9" fill="#fbf3e2"/>'
  }
  for (const [y, angle] of [[226, -6], [262, 5]]) b += `<g transform="rotate(${angle} 782 ${y + 10})">${r(696, y, 172, 20, '#a9744f', 3)}</g>`
  return b + '<path d="M606 214h22l-22 20Z" fill="#e8e0d0" opacity=".6"/>'
}
const lamp = () => '<circle cx="480" cy="206" r="60" fill="#ffd968" opacity=".18"/>'
  + rect(476, 214, 8, 132, '#3b3f52', 3) + rect(466, 190, 28, 30, '#ffe7a0', 6) + rect(462, 184, 36, 8, '#3b3f52', 3)
