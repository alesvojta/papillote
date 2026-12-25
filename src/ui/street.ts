/** The street with the player's venues: buying the house for sale and going from one venue to another. */
import { BISTRO_HOUSE, PAPILLOTE_HOUSE, RECIPE_IDS, SUSHI_HOUSE } from '../game/content'
import { buyBistro, buyPapillote, buySushiBar, canBuyBistro, goTo, openVenues, papilloteHouseBill, seesPapilloteHouse, seesStreet, seesSushiHouse, sushiHouseBill, type Bill, type Save, type Venue } from '../game/save'
import { t } from '../i18n'
import { playerArt, sprite, waiterArt } from './art'
import { ask } from './dialog'
import { img } from './dom'
import { amount, money } from './money'
import type { Page } from './shop'
import { sound } from './sound'

const houseArt = () => sprite('house', [
  ['M-34-4H34V44H-34Z', '#fbf3e2'], ['M-44 0L0-40L44 0Z', '#c9604b'], ['M-22 12H-2V44H-22Z', '#8a5a3c', 1], ['M8 10H26V28H8Z', '#ffd98a', 1],
])

/** The house for sale: what the player sees of it and what buying it takes. */
interface ForSale { price: number; about: string; affordable: boolean; question: { text: string; details?: string }; buy(s: Save): boolean }
function houseForSale(s: Save): ForSale | null {
  const w = t.street
  if (!s.venues.bistro) return { price: BISTRO_HOUSE.price, about: w.about, affordable: canBuyBistro(s), question: { text: w.buyText(amount(BISTRO_HOUSE.price)) }, buy: buyBistro }
  const fromPurses = (price: number, bill: Bill | null, about: string, text: string, buy: ForSale['buy']): ForSale =>
    ({ price, about, affordable: !!bill, question: { text, details: bill ? billTable(s, price, bill) : '' }, buy })
  if (!s.venues.sushi) return seesSushiHouse(s) ? fromPurses(SUSHI_HOUSE.price, sushiHouseBill(s), w.sushiAbout, w.sushiBuyText, buySushiBar) : null
  if (s.venues.papillote || !seesPapilloteHouse(s)) return null
  return fromPurses(PAPILLOTE_HOUSE.price, papilloteHouseBill(s), w.papilloteAbout, w.papilloteBuyText, buyPapillote)
}
/** A purse that pays nothing has no row. */
function billTable(s: Save, price: number, bill: Bill): string {
  const w = t.street, row = (from: string, sum: number, left: string) => `<tr><td>${from}</td><td>${money(sum)}</td><td>${left}</td></tr>`
  const purse = (from: string, venue: Venue, sum = bill[venue]) => sum ? row(from, sum, w.left(money(s.venues[venue]!.coins - sum))) : ''
  return `<table class="bill">${purse(w.fromBurgers, 'burgers')}${purse(w.fromBistro, 'bistro')}${purse(w.fromSushi, 'sushi')}${row(w.total, price, '')}</table>`
}

/** Going between the venues and buying the house for sale. Nothing until there is something to see. */
export function streetPage(s: Save): Page | null {
  if (!seesStreet(s)) return null
  const { burgers, bistro, sushi, papillote } = s.venues, w = t.street, four = seesPapilloteHouse(s), three = !four && seesSushiHouse(s), sale = houseForSale(s)
  const known = RECIPE_IDS.filter(r => burgers.recipes[r].owned).length
  const venue = (id: Venue) => {
    const { coins, shifts } = s.venues[id]!
    return `<div><span><b>${w[id]}</b><small>${bistro ? w.purse(money(coins), shifts) : w.burgerFacts(shifts, known, RECIPE_IDS.length)}</small></span>
    ${s.venue === id ? `<em>${w.here}</em>` : `<button class="big" data-go="${id}">${w.go}</button>`}</div>`
  }
  return {
    id: 'street', title: w.title, icon: houseArt(),
    // The third and the fourth house are worth a look as soon as they appear.
    offers: [...(sale && bistro ? [sushi ? 'fourth' : 'third'] : []), ...(sale?.affordable ? [`house${sale.price}`] : [])],
    // Whatever is for sale is paid from every purse there is.
    coins: sale && bistro ? `<small>${sushi ? w.all : w.both}</small>${money(openVenues(s).reduce((sum, v) => sum + s.venues[v]!.coins, 0))}` : undefined,
    html: `<div class="${four ? 'four' : three ? 'three' : ''}"><div class="houses">${img(four ? fullStreetArt(!!papillote) : three ? longStreetArt(!!sushi) : streetArt(!!bistro))}
      <div class="sign">${w.burgers}</div>${bistro ? `<div class="sign bistro-sign">${w.bistro}</div>${img(waiterArt(), 'rene')}` : ''}${sushi ? `<div class="sign sushi-sign">${w.sushi}</div>` : ''}${papillote ? `<div class="sign papillote-sign">${w.papillote}</div>` : ''}${sale
        ? `<div class="sale">${w.sale}<small>${money(sale.price)}</small></div>` : ''}
      ${img(playerArt(s.player.look), `pin ${s.venue}`)}</div>
    <div class="venues">${openVenues(s).map(venue).join('')}${sale
      ? `<div class="sold"><span><b>${w.house}</b><small>${sale.about}</small></span><button class="big" data-buy ${sale.affordable ? '' : 'disabled'}>${w.buy} ${money(sale.price)}</button></div>` : ''}</div></div>`,
    async act({ dataset: d }) {
      if (d.go) {
        if (!goTo(s, d.go as Venue)) return null
        sound.page()
        return 'left'
      }
      if (!sale || !await ask({ title: w.buyTitle, ...sale.question, yes: w.buy }) || !sale.buy(s)) return null
      sound.tierUp()
      // The second half of a double click must not land on something in the new venue's shop.
      await new Promise(done => setTimeout(done, 400))
      return 'left'
    },
  }
}

export const rect = (x: number, y: number, w: number, h: number, f: string, rx = 0, shadow = true) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${shadow ? ' filter="url(#s)"' : ''}/>`
const awning = (x: number, y: number, colour: string) =>
  `<g filter="url(#s)">${[0, 1, 2, 3, 4].map(i => `<path d="M${x + i * 34} ${y}h34v30a17 15 0 0 1-34 0Z" fill="${i % 2 ? '#fbf3e2' : colour}"/>`).join('')}</g>`

export const cut = (d: string, f: string, shadow = true) => `<path d="${d}" fill="${f}"${shadow ? ' filter="url(#s)"' : ''}/>`
export const oval = (x: number, y: number, a: number, b = a) => `M${x - a} ${y}A${a} ${b} 0 1 0 ${x + a} ${y}A${a} ${b} 0 1 0 ${x - a} ${y}Z`

const picture = (width: number, inside: string, height = 400, top = 0) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} ${width} ${height}" width="${width}" height="${height}"><filter id="s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="3.5" stdDeviation="2" flood-color="#2b1a10" flood-opacity=".38"/></filter>${inside}</svg>`)}`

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
/** The evening street with four houses: the same ones seen from a little farther, under a higher sky. 1600 × 516, shown 1180 wide. */
function fullStreetArt(owned: boolean): string {
  const r = rect, at = (dx: number, what: string) => `<g transform="translate(${dx} 0)">${what}</g>`
  let b = r(0, -116, 1600, 516, '#34466b', 0, false) + r(0, 120, 1600, 280, '#6d5a7c', 0, false) + r(0, 235, 1600, 170, '#b9766a', 0, false)
  for (const [x, y] of [[40, -70], [130, -20], [215, -92], [300, 10], [410, -40], [520, -88], [640, -62], [742, -96], [830, -24], [905, -78], [1010, -50], [1100, -94], [1178, -30], [1240, -84], [1560, -80], [1530, -28]]) b += `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff6dc"/>`
  b += '<circle cx="396" cy="24" r="29" fill="#f6e6b4"/>'
  // Clouds, roofs far away, and the pavement
  for (const [x, y] of [[120, 20], [640, -40], [960, -10]]) b += cut(`M${x} ${y}q4-16 24-14q12-20 36-10q22-6 28 12q22-2 26 12Z`, '#465a83', false)
  for (const x of [0, 390, 790, 1180]) b += `<path d="M${x} 340V215l55-45 55 45v-40h60v50l55-38 60 38v-60h50v65l45-32V340Z" fill="#5b4a66" opacity=".7"/>`
  b += r(-10, 340, 1620, 80, '#a08b7a') + r(-10, 340, 1620, 9, '#c9b59c', 0, false)
  return picture(1600, b + at(-40, burgerHouse()) + at(-140, bistroHouse(true)) + sushiHouse(true) + at(-90, lamp()) + at(310, lamp()) + at(710, lamp()) + at(1396, papilloteHouse(owned)), 516, -116)
}
export function burgerHouse(): string {
  const r = rect
  return '<path d="M52 112L76 62H384L408 112Z" fill="#8a4a38" filter="url(#s)"/>' + r(70, 108, 320, 236, '#6f9488', 4) + r(96, 140, 268, 40, '#fbf3e2', 8)
    + r(94, 212, 168, 96, '#efdcb8', 6) + r(102, 220, 152, 80, '#ffd98a', 3, false) + r(175, 220, 6, 80, '#efdcb8', 0, false) + awning(92, 200, '#c9604b')
    + r(286, 214, 78, 130, '#8a4a38', 5) + r(296, 226, 58, 52, '#ffd98a', 4, false) + '<circle cx="352" cy="298" r="5" fill="#dfb04e"/>'
}
/** Dark and boarded up until the player buys it. */
export function bistroHouse(owned: boolean): string {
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
export function sushiHouse(owned: boolean): string {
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
/** The parcel the game is named after, 100 wide around 0 0. */
const parcel = () => cut('M-30-2L-46-20L-50-9L-44 0L-50 10L-45 20L-30 6ZM30-2L46-20L50-9L44 0L50 10L45 20L30 6Z', '#efdcb8')
  + cut('M-34 0Q-26-26 0-26Q26-26 34 0Q26 26 0 26Q-26 26-34 0Z', '#fbf3e2') + cut('M-25-3Q-14-18 0-18Q14-18 25-3Q12 8 0 8Q-12 8-25-3Z', '#6d3f34', false)
  + cut('M-18-3Q-18-15-6-15Q4-20 11-13Q20-10 18-3Q8 4-18-3Z', '#5cb045', false) + cut('M-19-2Q-6-13 11-4L20-10V6L11 1Q-6 9-19-2Z', '#f0865e', false) + '<circle cx="7" cy="-9" r="6.5" fill="#ffe06a"/>'
  + cut('M-34 0Q-25-5-20 1T-8 4T6 5T18 2T34 0Q26 26 0 26Q-26 26-34 0Z', '#fbf3e2', false) + '<path d="M-22 11Q-12 20-3 21M22 11Q12 20 3 21" fill="none" stroke="#dcc597" stroke-width="2.5" stroke-linecap="round"/>'
/** Bulbs on a wire hanging between two points, `sag` lower in the middle. */
export function garland(x1: number, x2: number, y: number, sag: number, bulbs: number, size: number, colour = '#f0a92e'): string {
  let b = `<path d="M${x1} ${y}Q${(x1 + x2) / 2} ${y + sag * 2} ${x2} ${y}" fill="none" stroke="#3a4a40" stroke-width="${size / 3}"/>`
  for (let i = 1; i <= bulbs; i++) {
    const at = i / (bulbs + 1), cx = x1 + (x2 - x1) * at, cy = y + size * .9 + 4 * sag * at * (1 - at)
    b += `<circle cx="${cx}" cy="${cy}" r="${size * 2.6}" fill="#ffd968" opacity=".22"/><circle cx="${cx}" cy="${cy}" r="${size}" fill="${colour}"/>`
  }
  return b
}
/** Papillote, 380 wide around 0 and a floor taller than the others. Dark and boarded up until the player buys it. */
function papilloteHouse(owned: boolean): string {
  const r = rect, c = owned
    ? { wall: '#f6ead0', side: '#e6d3ab', green: '#2f5d49', deep: '#234838', brass: '#dfb04e', light: '#ffd98a', door: '#2f5d49', stripe: '#fbf3e2', handle: '#ffe9a6' }
    : { wall: '#a69c8b', side: '#8f8677', green: '#46534d', deep: '#3a4541', brass: '#94836a', light: '#2c3040', door: '#3f4a46', stripe: '#b3aa9a', handle: '#94836a' }
  const plank = (x: number, y: number, w: number, angle: number) => `<g transform="rotate(${angle} ${x + w / 2} ${y + 9})">${r(x, y, w, 19, '#a9744f', 3)}</g>`
  // A mansard roof with two dormers
  let b = cut('M-190 40Q-184-44-146-52H146Q184-44 190 40Z', c.green) + r(-152, -60, 304, 11, c.brass, 5)
  for (const x of [-116, 116]) b += cut(`M${x - 29} 32V-8A29 29 0 0 1 ${x + 29}-8V32Z`, c.wall) + cut(`M${x - 19} 32V-7A19 19 0 0 1 ${x + 19}-7V32Z`, c.light, false) + r(x - 2, -26, 4, 58, c.wall, 0, false) + r(x - 19, 4, 38, 4, c.wall, 0, false)
  // The gable with the parcel
  b += cut('M-66 40V-24Q-66-92 0-92Q66-92 66-24V40Z', c.wall) + `<circle cx="0" cy="-24" r="48" fill="${c.brass}" filter="url(#s)"/><circle cx="0" cy="-24" r="42" fill="${c.deep}"/>`
  b += owned ? `<g transform="translate(0 -24) scale(.74)">${parcel()}</g>` : plank(-54, -34, 108, -8)
  // Walls with pilasters, and the sign
  b += r(-174, 42, 348, 302, c.wall, 3)
  for (const x of [-174, 152]) b += r(x, 42, 22, 302, c.side, 2, false)
  b += r(-190, 34, 380, 13, c.brass, 4) + r(-174, 322, 348, 22, c.side, 0, false) + r(-146, 60, 292, 62, c.brass, 9) + r(-140, 66, 280, 50, c.deep, 6, false)
  // Tall windows with awnings, each with a table laid for two
  for (const x of [-101, 101]) {
    b += r(x - 47, 172, 94, 136, c.green, 5) + r(x - 39, 180, 78, 120, c.light, 3, false)
    b += owned ? cut(`M${x - 28} 268H${x + 28}L${x + 31} 288Q${x + 20} 294 ${x + 11} 288Q${x} 296 ${x - 11} 288Q${x - 20} 294 ${x - 31} 288Z`, '#fffaf0') + r(x - 2, 250, 4, 16, '#fbf3e2', 1, false)
      + `<circle cx="${x}" cy="246" r="9" fill="#fff3bf" opacity=".8"/><path d="M${x} 240q4 6 0 9q-4-3 0-9Z" fill="#e8862e"/>` + cut(oval(x - 17, 266, 8, 3) + oval(x + 17, 266, 8, 3), '#2f5d49', false)
      : r(x - 2, 180, 4, 120, c.green, 0, false)
    b += `<g filter="url(#s)">${[0, 1, 2, 3, 4].map(i => `<path d="M${x - 52.5 + i * 21} 160h21v26a10.5 10 0 0 1-21 0Z" fill="${i % 2 ? c.stripe : c.green}"/>`).join('')}</g>`
    if (!owned) b += plank(x - 58, 222, 116, -6) + plank(x - 58, 262, 116, 5)
  }
  // The double door under a fanlight
  b += cut('M-46 344V196A46 46 0 0 1 46 196V344Z', c.brass) + cut('M-39 344V197A39 39 0 0 1 39 197V344Z', c.door, false) + cut('M-31 194A31 31 0 0 1 31 194Z', c.light, false)
    + cut('M-1.5 194V163H1.5V194ZM-2 194L-23 172L-21 170L2 192ZM2 194L23 172L21 170L-2 192Z', c.door, false)
  for (const x of [-31, 6]) b += r(x, 208, 25, 76, c.light, 3, false)
  for (const x of [-9, 6]) b += r(x, 292, 3, 20, c.handle, 1, false)
  b += r(-1, 202, 2, 142, c.deep, 0, false)
  if (!owned) return b + plank(-60, 226, 120, 7) + plank(-60, 270, 120, -5)
  // A carpet, box trees, and lights along the whole house
  b += cut('M-40 341H40L58 374H-58Z', '#c9604b') + cut('M-33 341H-28L-44 374H-51ZM33 341H28L44 374H51Z', '#dfb04e', false)
  for (const x of [-68, 68]) b += r(x - 3, 296, 6, 28, '#8a5a3c', 0, false) + `<circle cx="${x}" cy="284" r="20" fill="#4f8f4c" filter="url(#s)"/>` + cut(oval(x - 7, 278, 4) + oval(x + 6, 288, 4) + oval(x + 3, 273, 3), '#7fb54a', false) + cut(`M${x - 15} 318H${x + 15}L${x + 11} 346H${x - 11}Z`, '#dfb04e')
  return b + garland(-160, 0, 129, 13, 6, 4.5) + garland(0, 160, 129, 13, 6, 4.5)
}
const lamp = () => '<circle cx="480" cy="206" r="60" fill="#ffd968" opacity=".18"/>'
  + rect(476, 214, 8, 132, '#3b3f52', 3) + rect(466, 190, 28, 30, '#ffe7a0', 6) + rect(462, 184, 36, 8, '#3b3f52', 3)
