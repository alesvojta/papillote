import { describe, expect, it } from 'vitest'
import {
  ALL_DISHES, cleanName, discover, estimate, factsOf, harmonyOf, NAME_LENGTH, PAIR_KEYS, pairsOf, PART_IDS, PART_KINDS, PARTS, partsKey, SPECIAL_IDS, SPECIALS, specialOf, stationOf, taste, tastingPrice,
  type Known, type PartKind,
} from '../src/papillote/dishes'
import { composedName, cs, en } from '../src/papillote/dishesTexts'
import { newPapillote } from '../src/papillote/save'
import type { Parts } from '../src/papillote/types'

const ignorant = (coins = 1000): Known & { coins: number } => ({ coins, tasted: [], specials: [] })
const wise = (): Known => ({ tasted: [...PAIR_KEYS], specials: [] })
const other = (p: Parts, k: PartKind, id: string) => ({ ...p, [k]: id }) as Parts

it('there are 600 dishes and all of them make sense', () => {
  expect(new Set(ALL_DISHES.map(partsKey)).size).toBe(600)
  expect(new Set(PART_IDS).size).toBe(PART_IDS.length)
  for (const p of ALL_DISHES) {
    const { price, cost, seconds, harmony, station } = factsOf(p)
    expect([1, 2, 3]).toContain(harmony)
    expect(station).toBe(stationOf(p.method))
    expect(price, partsKey(p)).toBeGreaterThanOrEqual(Math.round(cost * 1.4))
    // Next to 34 to 112 in the bistro, where a shift has far fewer guests
    expect(price).toBeGreaterThanOrEqual(9)
    expect(price).toBeLessThanOrEqual(60)
    expect(seconds).toBeGreaterThanOrEqual(6)
    expect(seconds).toBeLessThanOrEqual(14)
  }
})

describe('harmony', () => {
  it('comes from the six pairs, and good and bad dishes are both common', () => {
    const count = [1, 2, 3].map(h => ALL_DISHES.filter(p => harmonyOf(p) === h).length)
    for (const c of count) expect(c / 600).toBeGreaterThan(0.2)
    expect(PAIR_KEYS).toHaveLength(6 * 4 + 6 * 5 + 6 * 5 + 4 * 5 + 4 * 5 + 5 * 5)
    for (const p of ALL_DISHES) {
      const pairs = pairsOf(p)
      expect(pairs).toHaveLength(6)
      expect(pairs.every(x => PAIR_KEYS.includes(x.key))).toBe(true)
      // One clash costs a heart even among many good pairs.
      if (harmonyOf(p) === 3) expect(pairs.some(x => x.fit < 0), partsKey(p)).toBe(false)
    }
  })
  it('agrees with common sense', () => {
    const h = (main: string, method: string, side: string, seasoning: string) => harmonyOf({ main, method, side, seasoning } as Parts)
    expect(h('chicken', 'pan', 'potato', 'butter')).toBe(3)
    expect(h('salmon', 'grilled', 'salad', 'lemon')).toBe(3)
    expect(h('pear', 'baked', 'cream', 'honey')).toBe(3)
    expect(h('pear', 'cold', 'potato', 'garlic')).toBe(1)
    expect(h('mushroom', 'cold', 'salad', 'honey')).toBe(1)
    expect(h('beef', 'cold', 'potato', 'honey')).toBe(1)
  })
  it.each(PART_KINDS)('no %s is always the best or never any good', k => {
    const score = { hearts: (p: Parts) => harmonyOf(p), profit: (p: Parts) => { const f = factsOf(p); return (f.price - f.cost) / f.seconds } }
    for (const [what, of] of Object.entries(score)) {
      const contexts = ALL_DISHES.filter(p => p[k] === PARTS[k][0]), best = new Map<string, number>(), alone = new Map<string, number>(), worst = new Map<string, number>()
      for (const p of contexts) {
        const values = PARTS[k].map(id => of(other(p, k, id))), max = Math.max(...values), min = Math.min(...values)
        PARTS[k].forEach((id, i) => {
          if (values[i] === max) best.set(id, (best.get(id) ?? 0) + 1)
          if (values[i] === max && values.filter(v => v === max).length === 1) alone.set(id, (alone.get(id) ?? 0) + 1)
          if (values[i] === min) worst.set(id, (worst.get(id) ?? 0) + 1)
        })
      }
      for (const id of PARTS[k]) {
        expect(best.get(id) ?? 0, `${what}: ${id} is the best somewhere`).toBeGreaterThan(0)
        expect((alone.get(id) ?? 0) / contexts.length, `${what}: ${id} is not the only good one everywhere`).toBeLessThan(0.6)
        expect((worst.get(id) ?? 0) / contexts.length, `${what}: ${id} is not useless`).toBeLessThan(0.75)
      }
    }
  })
  it('every part can end up in a perfect dish, also with what the house starts with', () => {
    for (const k of PART_KINDS) for (const id of PARTS[k]) expect(ALL_DISHES.some(p => p[k] === id && harmonyOf(p) === 3), id).toBe(true)
    const { parts, boxes } = newPapillote()
    const first = ALL_DISHES.filter(p => parts.main.includes(p.main) && parts.side.includes(p.side) && parts.seasoning.includes(p.seasoning) && boxes.includes(stationOf(p.method)))
    expect(first.some(p => harmonyOf(p) === 3)).toBe(true)
  })
})

describe('prices', () => {
  it('grow with harmony, longer cooking and dearer ingredients on the same station', () => {
    const plain = ALL_DISHES.filter(p => !specialOf(p)).map(factsOf)
    for (const a of plain) for (const b of plain) if (a !== b && a.station === b.station && a.harmony >= b.harmony && a.seconds >= b.seconds && a.cost >= b.cost) expect(a.price).toBeGreaterThanOrEqual(b.price)
  })
})

describe('named combinations', () => {
  it('there are 20, all with three hearts, and they earn more than others like them', () => {
    expect(SPECIAL_IDS).toHaveLength(20)
    expect(new Set(SPECIAL_IDS.map(id => partsKey(SPECIALS[id]))).size).toBe(20)
    for (const id of SPECIAL_IDS) {
      const facts = factsOf(SPECIALS[id])
      expect(facts.special).toBe(id)
      expect(facts.harmony, id).toBe(3)
      for (const p of ALL_DISHES) { const f = factsOf(p); if (!f.special && f.station === facts.station && f.cost === facts.cost && f.seconds === facts.seconds) expect(facts.price).toBeGreaterThan(f.price) }
    }
  })
  it('every part belongs to at least two of them', () => {
    for (const k of PART_KINDS) for (const id of PARTS[k]) expect(SPECIAL_IDS.filter(s => SPECIALS[s][k] === id).length, id).toBeGreaterThanOrEqual(2)
  })
})

describe('tasting', () => {
  const salmon = SPECIALS.papillote
  it('costs the ingredients, reveals the pairs and finds a named combination', () => {
    const k = ignorant(100), before = estimate(salmon, k)
    expect(before).toMatchObject({ known: false, special: null, harmony: [1, 3] })
    expect(tastingPrice(salmon, k)).toBe(factsOf(salmon).cost)
    expect(taste(k, salmon)).toEqual({ harmony: 3, fresh: 'papillote' })
    expect(k).toEqual({ coins: 100 - factsOf(salmon).cost, tasted: pairsOf(salmon).map(x => x.key), specials: ['papillote'] })
    const { price } = factsOf(salmon)
    expect(estimate(salmon, k)).toMatchObject({ known: true, special: 'papillote', harmony: [3, 3], price: [price, price] })
    expect(taste(k, salmon)).toBeNull()
    expect(k.coins).toBe(100 - factsOf(salmon).cost)
  })
  it('needs enough coins', () => {
    const k = ignorant(factsOf(salmon).cost - 1)
    expect(taste(k, salmon)).toBeNull()
    expect(k).toEqual(ignorant(factsOf(salmon).cost - 1))
  })
  it('known pairs help with other dishes, and a dish with all of them known is free', () => {
    const k = ignorant()
    taste(k, salmon)
    expect(estimate({ ...salmon, side: 'rice' }, k).pairs.filter(x => x.fit !== null)).toHaveLength(3)
    const all = wise()
    expect(tastingPrice(SPECIALS.risotto, all)).toBe(0)
    expect(discover(all, SPECIALS.risotto)).toBe('risotto')
    expect(discover(all, SPECIALS.risotto)).toBeNull()
    expect(all.specials).toEqual(['risotto'])
  })
  it('an estimate never lies and never gives a named combination away', () => {
    const k = ignorant()
    for (const [i, p] of ALL_DISHES.entries()) if (i % 97 === 0) taste(k, p)
    for (const p of ALL_DISHES) {
      const facts = factsOf(p), e = estimate(p, k)
      expect(e.harmony[0]).toBeLessThanOrEqual(facts.harmony)
      expect(e.harmony[1]).toBeGreaterThanOrEqual(facts.harmony)
      if (e.known) expect(e.harmony).toEqual([facts.harmony, facts.harmony])
      if (facts.special && !k.specials.includes(facts.special)) {
        expect(e.special).toBeNull()
        expect(e.price[1]).toBeLessThan(facts.price)
      } else if (!facts.special) {
        expect(e.price[0]).toBeLessThanOrEqual(facts.price)
        expect(e.price[1]).toBeGreaterThanOrEqual(facts.price)
      }
    }
  })
})

describe('names', () => {
  it('every dish has its own in both languages, short enough for two lines', () => {
    for (const words of [cs, en]) {
      const names = [...ALL_DISHES.map(p => composedName(p, words)), ...Object.values(words.special)]
      expect(new Set(names).size).toBe(names.length)
      for (const name of names) {
        expect(name).toMatch(/^\p{Lu}/u)
        expect(name).not.toMatch(/undefined|\s{2}|^\s|\s$/)
        expect(name.length, name).toBeLessThanOrEqual(48)
      }
    }
  })
  it('Czech has the right genders, cases and prepositions', () => {
    const name = (...[main, method, side, seasoning]: [Parts['main'], Parts['method'], Parts['side'], Parts['seasoning']]) => composedName({ main, method, side, seasoning }, cs)
    expect(name('salmon', 'baked', 'potato', 'lemon')).toBe('Pečený losos s bramborem a citronem')
    expect(name('mushroom', 'pan', 'cream', 'herbs')).toBe('Restované houby na smetaně s bylinkami')
    expect(name('zucchini', 'pan', 'rice', 'butter')).toBe('Restovaná cuketa na másle s rýží')
    expect(name('pear', 'grilled', 'cream', 'honey')).toBe('Grilovaná hruška se šlehačkou a medem')
    expect(name('beef', 'cold', 'salad', 'garlic')).toBe('Hovězí carpaccio se salátem a česnekem')
    const ending: Record<string, RegExp> = { beef: /^(\S+é hovězí|Hovězí (steak|carpaccio))$/, chicken: /^\S+é kuře$/, salmon: /^\S+ý losos$/, zucchini: /^(\S+á cuketa|Cuketové carpaccio)$/, mushroom: /^\S+é houby$/, pear: /^\S+á hruška$/ }
    for (const main of PARTS.main) for (const method of PARTS.method) expect(cs.name.cooked[main][method]).toMatch(ending[main])
    // „se“ only before s, š and z
    for (const p of ALL_DISHES) expect(composedName(p, cs)).not.toMatch(/ s [sšzž]| se [^sšzž]/)
  })
  it('a name from the player is one short line without invisible characters', () => {
    expect(cleanName('  Babiččin \n oběd\u0000\u202e ')).toBe('Babiččin oběd')
    expect(cleanName('x'.repeat(500))).toHaveLength(NAME_LENGTH)
    expect([...cleanName('🍐'.repeat(500))!]).toHaveLength(NAME_LENGTH)
    for (const nothing of ['', '   ', '\u200b', undefined, null, 7, {}]) expect(cleanName(nothing)).toBeUndefined()
  })
})
