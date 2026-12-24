/** The street with the player's venues: buying the house for sale and going from one venue to another. */
import { BISTRO_HOUSE, RECIPE_IDS, SUSHI_HOUSE } from '../game/content'
import { buyBistro, buySushiBar, canBuyBistro, goTo, openVenues, seesStreet, seesSushiHouse, sushiHouseBill, venueOf, type Save, type Venue } from '../game/save'
import { t } from '../i18n'
import { playerArt, sprite, waiterArt } from './art'
import { ask, openCard } from './dialog'
import { img } from './dom'
import { amount, money } from './money'
import { sound } from './sound'

const houseArt = () => sprite('house', [
  ['M-34-4H34V44H-34Z', '#fbf3e2'], ['M-44 0L0-40L44 0Z', '#c9604b'], ['M-22 12H-2V44H-22Z', '#8a5a3c', 1], ['M8 10H26V28H8Z', '#ffd98a', 1],
])

/** Games in which the player has already looked at the third house. Lasts until the game is loaded again. */
const looked = new WeakSet<Save>()
/** Something on the street is worth a look: a house the player can pay for, or a third house that has just appeared. */
const hasNews = (s: Save) => canBuyBistro(s) || !!sushiHouseBill(s) || (seesSushiHouse(s) && !s.sushi && !looked.has(s))

/** The way to the street in the header of a break; nothing until there is something to see. */
export function streetButton(s: Save): string {
  if (!seesStreet(s)) return ''
  return `<button class="me staff" data-do="street" title="${t.street.title}" aria-label="${t.street.title}">${img(houseArt())}${hasNews(s) ? '<i></i>' : ''}</button>`
}

/** The house for sale: what the player sees of it and what buying it takes. */
interface ForSale { price: number; about: string; affordable: boolean; question: { text: string; details?: string }; buy(s: Save): boolean }
function houseForSale(s: Save): ForSale | null {
  const w = t.street
  if (!s.bistro) return { price: BISTRO_HOUSE.price, about: w.about, affordable: canBuyBistro(s), question: { text: w.buyText(amount(BISTRO_HOUSE.price)) }, buy: buyBistro }
  if (s.sushi || !seesSushiHouse(s)) return null
  const bill = sushiHouseBill(s), { price } = SUSHI_HOUSE
  return { price, about: w.sushiAbout, affordable: !!bill, question: { text: w.sushiBuyText, details: bill ? billTable(s.coins, s.bistro.coins, bill) : '' }, buy: buySushiBar }
}
function billTable(burgers: number, bistro: number, bill: { burgers: number; bistro: number }): string {
  const w = t.street, row = (from: string, sum: number, left: string) => `<tr><td>${from}</td><td>${money(sum)}</td><td>${left}</td></tr>`
  const purse = (from: string, coins: number, sum: number) => sum ? row(from, sum, w.left(money(coins - sum))) : ''
  return `<table class="bill">${purse(w.fromBurgers, burgers, bill.burgers)}${purse(w.fromBistro, bistro, bill.bistro)}${row(w.total, bill.burgers + bill.bistro, '')}</table>`
}

/** Opens the street over a break. `onMove` follows once the player is in the other venue. */
export function openStreet(over: HTMLElement, s: Save, onMove: () => void) {
  const { bistro, sushi } = s, w = t.street, three = seesSushiHouse(s), sale = houseForSale(s)
  const known = RECIPE_IDS.filter(r => s.recipes[r].owned).length
  const venue = (id: Venue) => {
    const { coins, shifts } = venueOf(s, id)!
    return `<div><span><b>${w[id]}</b><small>${bistro ? w.purse(money(coins), shifts) : w.burgerFacts(shifts, known, RECIPE_IDS.length)}</small></span>
    ${s.venue === id ? `<em>${w.here}</em>` : `<button class="big" data-go="${id}">${w.go}</button>`}</div>`
  }
  // Whatever is for sale is paid from every purse there is.
  const coins = !sale ? '' : `<div class="coins">${bistro ? `<small>${w.both}</small>${money(s.coins + bistro.coins)}` : money(s.coins)}</div>`
  if (three) looked.add(s)
  if (!hasNews(s)) over.querySelector('[data-do=street] i')?.remove()
  const close = openCard(over, three ? 'street three' : 'street', `<h2>${w.title}</h2>${coins}
    <div class="houses">${img(three ? longStreetArt(!!sushi) : streetArt(!!bistro))}
      <div class="sign">${w.burgers}</div>${bistro ? `<div class="sign bistro-sign">${w.bistro}</div>${img(waiterArt(), 'rene')}` : ''}${sushi ? `<div class="sign sushi-sign">${w.sushi}</div>` : ''}${sale
        ? `<div class="sale">${w.sale}<small>${money(sale.price)}</small></div>` : ''}
      ${img(playerArt(s.look), `pin ${s.venue}`)}</div>
    <div class="venues">${openVenues(s).map(venue).join('')}${sale
      ? `<div class="sold"><span><b>${w.house}</b><small>${sale.about}</small></span><button class="big" data-buy ${sale.affordable ? '' : 'disabled'}>${w.buy} ${money(sale.price)}</button></div>` : ''}</div>`,
  async button => {
    if (button.dataset.go) {
      if (!goTo(s, button.dataset.go as Venue)) return
      sound.page()
    } else {
      if (!sale || !await ask({ title: w.buyTitle, ...sale.question, yes: w.buy }) || !sale.buy(s)) return
      sound.tierUp()
      // The second half of a double click must not land on something in the new venue's shop.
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

const picture = (width: number, inside: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 400" width="${width}" height="400"><filter id="s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="3.5" stdDeviation="2" flood-color="#2b1a10" flood-opacity=".38"/></filter>${inside}</svg>`)}`

/** The evening street, 960 × 400. The names on the houses are laid over it as text. */
function streetArt(owned: boolean): string {
  const r = rect
  let b = r(0, 0, 960, 400, '#34466b', 0, false) + r(0, 150, 960, 250, '#6d5a7c', 0, false) + r(0, 235, 960, 170, '#b9766a', 0, false)
  for (const [x, y] of [[60, 40], [190, 24], [470, 50], [505, 120], [900, 34], [455, 18], [930, 110]]) b += `<circle cx="${x}" cy="${y}" r="2" fill="#fff6dc"/>`
  b += '<circle cx="482" cy="80" r="22" fill="#f6e6b4"/>'
  // Roofs far away, and the pavement
  b += '<path d="M0 330V230l50-40 50 40v-60h70v60l60-45 60 45V330ZM380 330V215l55-45 55 45v-30h60v40l50-35 50 35V330ZM860 330V210l60-45 50 45V330Z" fill="#5b4a66" opacity=".7"/>'
  b += r(-10, 340, 980, 70, '#a08b7a') + r(-10, 340, 980, 9, '#c9b59c', 0, false)
  return picture(960, b + burgerHouse() + bistroHouse(owned) + lamp())
}
/** The evening street with three houses, 1180 × 400, in the same scale as the one with two. */
function longStreetArt(owned: boolean): string {
  const r = rect, at = (dx: number, house: string) => `<g transform="translate(${dx} 0)">${house}</g>`
  let b = r(0, 0, 1180, 400, '#34466b', 0, false) + r(0, 150, 1180, 250, '#6d5a7c', 0, false) + r(0, 235, 1180, 170, '#b9766a', 0, false)
  for (const [x, y] of [[24, 34], [150, 22], [290, 38], [420, 18], [600, 16], [772, 30], [815, 60], [905, 16], [1070, 22], [1150, 48]]) b += `<circle cx="${x}" cy="${y}" r="2" fill="#fff6dc"/>`
  b += '<circle cx="390" cy="64" r="22" fill="#f6e6b4"/>'
  b += '<path d="M0 330V230l50-40 50 40v-60h70v60l60-45 60 45V330ZM290 330V215l55-45 55 45v-30h60v40l50-35 50 35V330ZM690 330V215l55-45 55 45v-30h60v40l50-35 50 35V330ZM1080 330V210l60-45 50 45V330Z" fill="#5b4a66" opacity=".7"/>'
  b += r(-10, 340, 1200, 70, '#a08b7a') + r(-10, 340, 1200, 9, '#c9b59c', 0, false)
  return picture(1180, b + at(-40, burgerHouse()) + at(-140, bistroHouse(true)) + sushiHouse(owned) + at(-90, lamp()) + at(310, lamp()))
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
/** The sushi bar, 812 to 1168 across. Dark and boarded up until the player buys it. */
function sushiHouse(owned: boolean): string {
  const r = rect, light = owned ? '#ffd98a' : '#2c3040', wood = owned ? '#dcb27a' : '#8b7f70', edge = owned ? '#c99a63' : '#776c61', dark = owned ? '#222d4e' : '#373c50'
  const flat = (d: string, f: string) => `<path d="${d}" fill="${f}"/>`, cut = (d: string, f: string) => `<path d="${d}" fill="${f}" filter="url(#s)"/>`
  // Walls between two wooden posts, and a roof with turned-up eaves
  let b = r(830, 100, 320, 244, owned ? '#2b3b6c' : '#4d5268', 4) + r(830, 328, 320, 16, dark, 2, false) + r(830, 108, 12, 236, edge, 2) + r(1138, 108, 12, 236, edge, 2)
  b += cut('M812 98Q858 92 878 46H1102Q1122 92 1168 98L1162 114Q990 104 818 114Z', owned ? '#1f2947' : '#333849') + r(868, 38, 244, 12, edge, 5)
  for (const x of [930, 990, 1050]) b += flat(`M${x - 2} 54h4l${(x - 990) / 12} 46h-4Z`, owned ? '#2f3d63' : '#3f4558')
  b += r(856, 132, 268, 42, wood, 6)
  // The window with a wooden lattice
  b += r(848, 204, 142, 108, wood, 5) + r(856, 212, 126, 92, light, 3, false)
  if (owned) {
    // Plates going round behind the glass
    b += r(856, 278, 126, 26, '#39434f', 0, false) + r(856, 282, 126, 18, '#56626e', 0, false)
    for (const [x, plate, roll] of [[877, '#8fd14f', '#1c2b25'], [919, '#2473c4', '#ff7a33'], [961, '#e8327f', '#fff6ea']] as const) b += `<ellipse cx="${x}" cy="288" rx="16" ry="6" fill="${plate}"/>`
      + [-6, 6].map(d => flat(`M${x + d - 5} 276v9a5 3 0 0 0 10 0v-9Z`, roll) + `<ellipse cx="${x + d}" cy="276" rx="5" ry="3" fill="#fffdf5"/>`).join('')
  }
  for (const x of [886, 917, 948]) b += r(x, 212, 4, owned ? 34 : 92, wood, 0, false)
  b += r(856, 244, 126, 4, wood, 0, false)
  // The sliding door
  b += r(1036, 200, 76, 144, owned ? '#8f6238' : '#4a4440', 4) + r(1044, 210, 60, 92, light, 3, false) + r(1072, 210, 4, 92, owned ? '#8f6238' : '#4a4440', 0, false)
    + r(1044, 272, 60, 4, owned ? '#8f6238' : '#4a4440', 0, false) + r(1096, 306, 5, 20, wood, 2, false)
  if (!owned) {
    for (const [y, angle] of [[224, -6], [262, 5]]) b += `<g transform="rotate(${angle} 919 ${y + 10})">${r(846, y, 150, 20, '#a9744f', 3)}</g>`
    return b + `<g transform="rotate(-5 1074 232)">${r(1020, 222, 108, 20, '#a9744f', 3)}</g>`
  }
  for (const x of [1012, 1134]) b += `<circle cx="${x}" cy="222" r="36" fill="#ffb45e" opacity=".24"/>`
  // The curtain over the door, in four strips with a ring across them
  b += `<g filter="url(#s)">${[0, 1, 2, 3].map(i => flat(`M${1031 + i * 22} 198h20.500v${i % 3 ? 54 : 50}h-20.500Z`, '#fbf3e2')).join('')}</g>`
    + `<circle cx="1074" cy="225" r="14" fill="none" stroke="#c9604b" stroke-width="6"/>` + [1052.2, 1074.2, 1096.2].map(x => r(x - .7, 200, 1.5, 50, '#cdbfa5', 0, false)).join('') + r(1022, 194, 104, 7, wood, 3)
  // Paper lanterns
  for (const x of [1012, 1134]) b += r(x - 1, 174, 2, 22, '#15192b', 0, false) + r(x - 7, 194, 14, 6, '#3a2a30', 1)
    + cut(`M${x - 8} 199Q${x - 21} 221 ${x - 8} 243H${x + 8}Q${x + 21} 221 ${x + 8} 199Z`, '#d9604a') + flat(`M${x - 13} 209H${x + 13}V211H${x - 13}ZM${x - 14.500} 220H${x + 14.500}V222H${x - 14.500}ZM${x - 13} 231H${x + 13}V233H${x - 13}Z`, '#f7ab7c') + r(x - 7, 242, 14, 5, '#3a2a30', 1)
  return b
}
const lamp = () => '<circle cx="480" cy="206" r="60" fill="#ffd968" opacity=".18"/>'
  + rect(476, 214, 8, 132, '#3b3f52', 3) + rect(466, 190, 28, 30, '#ffe7a0', 6) + rect(462, 184, 36, 8, '#3b3f52', 3)
