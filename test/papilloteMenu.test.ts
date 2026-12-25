import { describe, expect, it } from 'vitest'
import { PART_PRICE, PLACE_PRICE, TASTE } from '../src/papillote/content'
import { ALL_DISHES, factsOf, PART_IDS } from '../src/papillote/dishes'
import { buyParts, buyPlace, deleteDish, missingParts, obstacleTo, offer, partsPrice, placePrice, renameDish, saveDish, withdraw } from '../src/papillote/menu'
import { bookShift, grownPapillote, newPapillote, readPapillote, setupOf, type PapilloteSave } from '../src/papillote/save'
import { PapilloteShift } from '../src/papillote/shift'
import { drawKind, GUEST_KINDS, nextComing, pick, seemsToSuit, sharesOf, suits, type Coming } from '../src/papillote/tastes'
import type { GuestKind, ItemKind, Parts } from '../src/papillote/types'
import { playMany, playShift, PLAYERS } from './papillotePlayer'
import { seeded } from './seeded'

/** Set to true to see the numbers. */
const SHOW = false

const dish = (words: string): Parts => {
  const [main, method, side, seasoning] = words.split(' ')
  return { main, method, side, seasoning } as Parts
}
/** The first restaurant with everything in its place and one table more. */
function small(): PapilloteSave {
  const s = newPapillote(), items: [ItemKind, number, number][] = [['stove', 0, 1], ['board', 0, 4], ['pass', 3, 3], ['table2', 5, 1], ['table2', 5, 3], ['table2', 5, 5]]
  return { ...s, boxes: [], room: { cols: 10, rows: 7, edge: 3, items: items.map(([kind, x, y], i) => ({ id: i + 1, kind, x, y, level: 1 })) } }
}
const serving = (s: PapilloteSave, coming: Coming, ...menu: string[]): PapilloteSave => ({ ...s, coming, dishes: menu.map((d, i) => ({ id: i + 1, ...dish(d) })), menu: menu.map((_, i) => i + 1) })

describe('kinds of guests', () => {
  it('each likes some dishes and no dish pleases everybody', () => {
    for (const k of GUEST_KINDS) {
      const share = ALL_DISHES.filter(d => suits(k, d)).length / ALL_DISHES.length
      expect(share).toBeGreaterThan(0.1)
      expect(share).toBeLessThan(0.6)
    }
    expect(Math.max(...ALL_DISHES.map(d => GUEST_KINDS.filter(k => suits(k, d)).length))).toBe(3)
  })
  it('what they say is what they want', () => {
    expect(suits('meat', dish('chicken pan potato butter'))).toBe(true)
    expect(suits('meat', dish('salmon pan potato butter'))).toBe(false)
    expect(suits('hurry', dish('beef cold bread garlic'))).toBe(true)
    expect(suits('hurry', dish('beef pan bread garlic'))).toBe(false)
    for (const d of ALL_DISHES) expect(suits('hurry', d)).toBe(factsOf(d).seconds <= TASTE.quick)
  })
  it('only tasting tells what a gourmet will like', () => {
    const good = dish('chicken pan potato butter'), bad = dish('pear pan potato garlic'), known = { tasted: [] as string[], specials: [] }
    expect(seemsToSuit('gourmet', good, known)).toBeNull()
    expect(seemsToSuit('meat', good, known)).toBe(true)
    expect(seemsToSuit('gourmet', good, grownPapillote())).toBe(true)
    expect(seemsToSuit('gourmet', bad, grownPapillote())).toBe(false)
  })
  it('order what they like, or something else rather than nothing', () => {
    const menu = ['beef pan bread lemon', 'salmon pan potato garlic', 'pear baked potato garlic'].map(d => ({ parts: dish(d) })), rng = seeded(3)
    for (let i = 0; i < 30; i++) {
      expect(pick('meat', menu, rng)).toEqual({ dish: menu[0], suits: true })
      expect(pick('sweet', menu, rng)).toEqual({ dish: menu[2], suits: true })
      // A vegetarian avoids meat and fish as long as there is a choice.
      expect(pick('veggie', menu, rng)).toEqual({ dish: menu[2], suits: false })
      expect(pick('veggie', menu.slice(0, 1), rng)).toEqual({ dish: menu[0], suits: false })
    }
  })
  it('come as announced', () => {
    const shares = sharesOf(['sweet', 'hurry']), rng = seeded(5), seen: Partial<Record<GuestKind, number>> = {}
    expect(Object.values(shares).reduce((a, b) => a + b)).toBeCloseTo(1)
    for (let i = 0; i < 4000; i++) { const k = drawKind(shares, rng); seen[k] = (seen[k] ?? 0) + 1 / 4000 }
    for (const k of GUEST_KINDS) expect(seen[k]).toBeCloseTo(shares[k], 1)
    expect(GUEST_KINDS).toContain(drawKind({}, rng))
  })
  it('somebody else comes next time, and loading the game does not change who', () => {
    const rng = seeded(9), s = small(), seen = new Set<GuestKind>()
    for (let i = 0; i < 200; i++) {
      const last = s.coming[0]
      s.coming = nextComing(s.coming, rng)
      expect(s.coming[0]).not.toBe(last)
      expect(s.coming[1]).not.toBe(s.coming[0])
      seen.add(s.coming[0])
    }
    expect(seen.size).toBe(GUEST_KINDS.length)
    expect(readPapillote(JSON.parse(JSON.stringify(s)))!.coming).toEqual(s.coming)
    const before = [...s.coming]
    bookShift(s, { earned: 0, spent: 0, served: 0, lost: 0, practice: { walk: 0, cook: 0, table: 0 } }, rng)
    expect(s.coming).not.toEqual(before)
    // Anything else in the file gives way to those who come first.
    for (const coming of [undefined, 'meat', ['meat'], ['meat', 'meat'], ['meat', 'critic']]) expect(readPapillote({ coming })!.coming).toEqual(['meat', 'veggie'])
  })
})

describe('dishes and the menu', () => {
  const chicken = dish('chicken pan potato butter'), pear = dish('pear cold cream honey')
  it('the same combination is saved only once, and goes on the menu while there is a place', () => {
    const s = small()
    expect(saveDish(s, { ...chicken, name: ' Moje  kuře ' })).toEqual({ id: 1, ...chicken, name: 'Moje kuře' })
    expect(saveDish(s, chicken)).toBeNull()
    for (const d of ['zucchini pan potato butter', 'zucchini cold salad lemon', 'chicken cold salad lemon']) expect(saveDish(s, dish(d))).not.toBeNull()
    expect(s.menu).toEqual([1, 2, 3])
    expect(obstacleTo(s, s.dishes[3])).toBe('full')
    withdraw(s, s.dishes[0])
    expect(offer(s, s.dishes[3])).toBe(true)
    expect(offer(s, s.dishes[3])).toBe(false)
    expect(s.menu).toEqual([2, 3, 4])
    renameDish(s.dishes[0], '')
    expect(s.dishes[0]).toEqual({ id: 1, ...chicken })
    deleteDish(s, s.dishes[1])
    expect([s.menu, s.dishes.map(d => d.id)]).toEqual([[3, 4], [1, 3, 4]])
    expect(readPapillote(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
  it('a dish without its station stays off the menu, and one already there is not served', () => {
    const s = small(), roast = saveDish(s, dish('chicken baked potato butter'))!
    expect([s.menu, obstacleTo(s, roast), offer(s, roast)]).toEqual([[], 'station', false])
    saveDish(s, chicken)
    s.menu.push(roast.id)
    expect(setupOf(s).menu.map(d => d.parts)).toEqual([chicken])
  })
  it('parts are bought all at once and only when the player can pay', () => {
    const s = small(), price = partsPrice(['pear', 'cream', 'honey'])
    expect(missingParts(s, pear)).toEqual(['pear', 'cream', 'honey'])
    expect(saveDish(s, pear)).toBeNull()
    s.coins = price - 1
    expect(buyParts(s, pear)).toBe(false)
    s.coins = price + 5
    expect(buyParts(s, pear)).toBe(true)
    expect(buyParts(s, pear)).toBe(false)
    expect([s.coins, missingParts(s, pear)]).toEqual([5, []])
    expect(readPapillote(JSON.parse(JSON.stringify(s)))).toEqual(s)
    // Everything that is not there from the start has a price.
    const { main, side, seasoning } = newPapillote().parts, start: string[] = [...main, ...side, ...seasoning, 'pan', 'baked', 'grilled', 'cold']
    expect(PART_IDS.filter(id => !start.includes(id)).sort()).toEqual(Object.keys(PART_PRICE).sort())
  })
  it('the menu grows from three places to six', () => {
    const s = small()
    expect(buyPlace(s)).toBe(false)
    s.coins = PLACE_PRICE.reduce((a, b) => a + b)
    while (placePrice(s) !== null) expect(buyPlace(s)).toBe(true)
    expect([s.menuSize, s.coins, buyPlace(s)]).toEqual([6, 0, false])
  })
})

describe('a shift with tastes', () => {
  it('whoever finds theirs pays more and it can be read afterwards', () => {
    const s = new PapilloteShift(setupOf(serving(small(), ['meat', 'veggie'], 'chicken pan potato butter', 'zucchini cold salad lemon')), seeded(4))
    let paid = 0
    const drain = s.drain.bind(s)
    s.drain = () => { const events = drain(); for (const e of events) if (e.type === 'paid') paid += e.pleased; return events }
    playShift(s, PLAYERS.skilled, seeded(5))
    const { content, kinds, served, earned } = s.result, all = Object.values(kinds!)
    expect(all.reduce((n, k) => n + k.served, 0)).toBe(served)
    expect(all.reduce((n, k) => n + k.pleased, 0)).toBe(content!.pleased)
    expect(paid).toBe(content!.pleased)
    expect(kinds!.meat!.pleased).toBe(kinds!.meat!.served)
    expect(kinds!.sweet?.pleased ?? 0).toBe(0)
    expect(s.taste.extra).toBe(content!.pleased * TASTE.extra)
    expect(content!.hearts).toBe(served * 3)
    expect(earned).toBeGreaterThan(s.taste.extra)
  })
  it('a menu with a single dish works for everybody', () => {
    for (const d of ['beef baked rice lemon', 'zucchini cold salad lemon', 'pear pan potato garlic']) {
      const r = playMany(serving(grownPapillote(), ['veggie', 'sweet'], d), 'skilled', 3)
      expect(r.served).toBeGreaterThan(10)
    }
  })
})

describe('a varied menu', { timeout: SHOW ? 600_000 : 60_000 }, () => {
  const SHIFTS = SHOW ? 24 : 10
  const run = (s: PapilloteSave, crowd: number, shifts = SHIFTS) => playMany(s, 'skilled', shifts, { crowd })
  // Those that came out best among the most profitable dishes of every main ingredient and station.
  const SINGLES = ['beef pan cream butter', 'beef cold bread garlic', 'mushroom pan cream herbs', 'pear cold salad honey']
  const VARIED = ['beef pan cream butter', 'mushroom pan cream herbs', 'pear baked cream honey']
  const say = (...words: unknown[]) => { if (SHOW) console.log(words.map(w => typeof w === 'number' ? w.toFixed(w < 1 ? 2 : 0) : w).join(' ')) }
  it('beats the best single dish, whoever comes', () => {
    for (const crowd of SHOW ? [10, 18] : [18]) {
      const total = { best: 0, varied: 0 }
      GUEST_KINDS.forEach((k, i) => {
        const coming: Coming = [k, GUEST_KINDS[(i + 1) % GUEST_KINDS.length]], menu = (...dishes: string[]) => serving(grownPapillote(), coming, ...dishes)
        const singles = SINGLES.map(d => ({ d, ...run(menu(d), crowd, SHOW ? SHIFTS : 4) })).sort((a, b) => b.profit - a.profit)
        const best = run(menu(singles[0].d), crowd), varied = run(menu(...VARIED), crowd)
        say(coming.join('+'), `crowd ${crowd}:`, singles[0].d, best.profit, best.mood, '| varied', varied.profit, varied.mood, `+${Math.round((varied.profit / best.profit - 1) * 100)} %`)
        // A few shifts are not enough to tell a small difference, so one kind may come out even.
        expect(varied.profit).toBeGreaterThan(best.profit * 0.95)
        total.best += best.profit
        total.varied += varied.profit
      })
      expect(total.varied).toBeGreaterThan(total.best * 1.05)
    }
  })
  it('already pays off with what the player starts with, and harmony matters', () => {
    const coming: Coming = ['meat', 'veggie'], [one, two] = ['chicken cold salad lemon', 'zucchini cold salad lemon'].map(d => run(serving(small(), coming, d), 10).profit)
    const both = run(serving(small(), coming, 'chicken pan potato butter', 'zucchini cold salad lemon'), 10).profit
    // The same ingredients and stations, only the seasonings swapped.
    const clashing = run(serving(small(), coming, 'chicken pan salad butter', 'zucchini cold potato butter'), 10).profit
    say('start: chicken', one, 'courgette', two, 'both', both, 'out of tune', clashing)
    expect(both).toBeGreaterThan(Math.max(one, two) * 1.05)
    expect(both).toBeGreaterThan(clashing * 1.2)
  })
  it('that misses the guests who come earns less than one that fits them', () => {
    const coming: Coming = ['sweet', 'veggie'], fits = run(serving(grownPapillote(), coming, 'pear baked cream honey', 'mushroom pan cream herbs', 'zucchini grilled bread garlic'), 18), misses = run(serving(grownPapillote(), coming, 'chicken baked potato butter', 'chicken pan rice lemon', 'chicken grilled salad garlic'), 18)
    say('fits', fits.profit, fits.mood, 'misses', misses.profit, misses.mood)
    expect(fits.profit).toBeGreaterThan(misses.profit * 1.05)
  })
})
