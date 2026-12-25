import { describe, expect, it } from 'vitest'
import { BISTRO_UPGRADES, DISH_IDS } from '../src/bistro/content'
import { buyDishPortions, canOpenBistro, grownBistro, newBistro, rescueBistro } from '../src/bistro/save'
import { BistroShift } from '../src/bistro/shift'
import { canOpen, SoloBreak } from '../src/game/break'
import { BISTRO_HOUSE, PAPILLOTE_HOUSE, RECIPE_IDS, RECORD_IDS, RECORDS, SUSHI_HOUSE } from '../src/game/content'
import { masteryOf } from '../src/game/mastery'
import { buyBistro, buyPapillote, buyRecord, buySushiBar, canBuyBistro, chooseRecord, goTo, newSave, nextRecord, offersRecord, openBistro, openSushi, openVenues, papilloteHouseBill, parseSave, seesPapilloteHouse, seesStreet, seesSushiHouse, sushiHouseBill, type Save } from '../src/game/save'
import { found, parseShared, readCopy } from '../src/net/shared'
import { KINDS, SUSHI_UPGRADES } from '../src/sushi/content'
import { newPapillote } from '../src/papillote/save'
import { canOpenSushi, grownSushi, newSushi, rescueSushi, setupOf } from '../src/sushi/save'
import { SushiShift } from '../src/sushi/shift'
import { seeded } from './seeded'

/** A game well under way in both venues. */
function both(): Save {
  const save = { ...newSave(), name: 'Jana', coins: 700, shifts: 21, records: ['tiptoe', 'swing', 'valse'] } as Save
  save.cooks = ['fries', null]
  save.bistro = { ...grownBistro(), coins: 123, shifts: 4, gramophone: 'mix', playing: 'swing' }
  return save
}
/** A game with the sushi bar as well. */
function three(): Save {
  const save = both()
  save.records = [...save.records, 'festival']
  save.sushi = { ...grownSushi(), coins: 456, shifts: 2, gramophone: 'swing', playing: 'swing' }
  return save
}
const reload = (save: unknown) => parseSave(JSON.stringify(save))
/** The burger bar and the player, without the bistro. */
const burgers = ({ bistro: _, ...rest }: Save) => rest

describe('a saved game with two venues', () => {
  it('survives storing, export and import', () => {
    expect(reload(both())).toEqual(both())
  })
  it('reads every older version as a burger bar just as the player left it', () => {
    const { bistro: _, ...published } = { ...both(), records: ['tiptoe', 'swing'] }
    expect(reload(published)).toEqual({ ...published, bistro: null, sushi: null })
    const { cooks: _c, records: _r, gramophone: _g, playing: _p, ...older } = published
    expect(reload({ ...older, version: 1 })).toMatchObject({ name: 'Jana', coins: 700, shifts: 21, cooks: [], records: ['tiptoe'], bistro: null })
    expect(reload({ ...older, version: 2, coins: 9800 })).toMatchObject({ version: 3, coins: 700, shifts: 21 })
  })
  it('drops René hired in the burger bar during testing', () => {
    for (const waiter of ['working', 'off', null]) expect(reload({ ...both(), waiter })).toEqual(both())
  })
  it('repairs a damaged or forged bistro and leaves the burger bar alone', () => {
    for (const bistro of [null, 'x', 7, true, []]) expect(reload({ ...both(), bistro })).toEqual({ ...both(), records: ['tiptoe', 'swing'], bistro: null })
    const forged = {
      coins: -5, shifts: 'x', stock: { salmon: 2.7, patty: 9, pear: null, dill: -1 }, recipes: ['burger', 'pear', 'pear', { x: 1 }],
      upgrades: { oven: 99, table: -1, tray: '1', helipad: 3 }, stars: { salmon: { tier: 4, unlocked: 3, progress: 2 }, pear: { tier: 9, unlocked: 'x' }, vegetables: null, burger: 7 }, gramophone: 'bossa', playing: 'bossa', cooks: ['burger'],
    }
    const save = reload({ ...both(), bistro: forged })!, empty = Object.fromEntries(Object.keys(newBistro().stock).map(i => [i, 0]))
    expect(save.bistro).toEqual({
      coins: 0, shifts: 0, stock: { ...empty, salmon: 2 }, recipes: ['salmon', 'vegetables', 'pear'],
      stars: { ...masteryOf(DISH_IDS), salmon: { tier: 3, unlocked: 3, progress: 2 } },
      upgrades: { oven: BISTRO_UPGRADES.oven.length, table: 0, tray: 0, pass: 0 }, gramophone: 'valse', playing: 'valse',
    })
    expect(burgers(save)).toEqual(burgers(both()))
    expect(reload({ ...both(), bistro: { stock: 5, recipes: 'x', upgrades: null } })!.bistro).toMatchObject({ coins: 0, recipes: ['salmon', 'vegetables'] })
  })
  it('opens the bistro from scratch, and only once', () => {
    const save: Save = { ...both(), records: ['tiptoe', 'swing'], bistro: null }
    expect(openBistro(save)).toMatchObject({ ...newBistro(), gramophone: 'valse', playing: 'valse' })
    openBistro(save).coins = 77
    expect(openBistro(save).coins).toBe(77)
    expect(burgers(save)).toEqual(burgers(both()))
  })
})

describe('a saved game with the sushi bar', () => {
  it('survives storing, export and import', () => {
    expect(reload(three())).toEqual(three())
    expect(reload({ ...three(), venue: 'sushi' })).toEqual({ ...three(), venue: 'sushi' })
  })
  it('reads a published game with a bistro just as the player left it', () => {
    const { sushi: _, ...published } = both()
    expect(reload(published)).toEqual({ ...published, sushi: null })
    expect(reload({ ...published, venue: 'sushi' })!.venue).toBe('burgers')
  })
  it('repairs a damaged or forged sushi bar and leaves the other venues alone', () => {
    for (const sushi of [null, 'x', 7, true, []]) expect(reload({ ...both(), sushi })).toEqual(both())
    const forged = {
      coins: -5, shifts: 'x', stock: { rice: 2.7, patty: 9, tuna: null, nori: -1 }, kinds: ['tuna', 'tuna', 'burger', { x: 1 }],
      upgrades: { cat: 99, belt: 2, stools: -1, covers: '1', helipad: 3 }, stars: { tuna: { tier: 0, unlocked: 99, progress: -1 }, salmon: 'x' }, gramophone: 'bossa', playing: 'moon',
    }
    const empty = Object.fromEntries(Object.keys(newSushi().stock).map(i => [i, 0]))
    expect(reload({ ...both(), sushi: forged })).toEqual({ ...both(), records: [...both().records, 'festival'], sushi: {
      coins: 0, shifts: 0, stock: { ...empty, rice: 2 }, kinds: ['cucumber', 'salmon', 'tuna'],
      stars: { ...masteryOf(KINDS), tuna: { tier: 1, unlocked: 4, progress: 0 } },
      upgrades: { cat: SUSHI_UPGRADES.cat.length, stools: 0, covers: 0, knife: 0 }, gramophone: 'festival', playing: 'festival',
    } })
    expect(reload({ ...both(), sushi: { stock: 5, kinds: 'x', upgrades: null } })!.sushi).toMatchObject({ coins: 0, kinds: ['cucumber', 'salmon'] })
  })
  it('opens from scratch, only once and only for somebody with a bistro', () => {
    const save = both()
    expect(openVenues(save)).toEqual(['burgers', 'bistro'])
    expect(goTo(save, 'sushi')).toBe(false)
    expect(openSushi(save)).toMatchObject(newSushi())
    openSushi(save)!.coins = 77
    expect(openSushi(save)!.coins).toBe(77)
    expect({ ...save, sushi: null }).toEqual({ ...both(), records: [...both().records, 'festival'] })
    expect(openVenues(save)).toEqual(['burgers', 'bistro', 'sushi'])
    const early = newSave()
    expect([openSushi(early), early]).toEqual([null, newSave()])
    expect(reload({ ...three(), bistro: null, venue: 'sushi' })).toMatchObject({ bistro: null, sushi: null, venue: 'burgers' })
  })
  it('has its own purse and gramophone, and the player can go to any open venue', () => {
    const save = three()
    save.sushi!.coins = RECORDS.bossa.price!
    expect(buyRecord(save, 'bossa', save.sushi!)).toBe(true)
    expect([save.coins, save.bistro!.coins, save.sushi!.coins]).toEqual([700, 123, 0])
    expect([save.gramophone, save.bistro!.gramophone, save.sushi!.gramophone]).toEqual(['tiptoe', 'mix', 'bossa'])
    expect(buyRecord(save, 'tango', save.sushi!)).toBe(false)
    expect([goTo(save, 'sushi'), goTo(save, 'sushi'), goTo(save, 'bistro'), goTo(save, 'burgers')]).toEqual([true, false, true, true])
  })
  it('gets the takings only when the shift ends, and no other venue gets anything', () => {
    const save = three(), s = new SushiShift(save.sushi!, seeded(1))
    s.tick(0.05)
    s.coins = 60
    expect(s.purse).toBe(516)
    s.timeLeft = 0
    expect(save).toEqual(three())
    s.tick(0)
    s.tick(0)
    expect(save).toEqual({ ...three(), sushi: { ...three().sushi, coins: 516, shifts: 3 } })
  })
  it('grows with what was learned and bought', () => {
    expect(setupOf(newSushi())).toEqual({ kinds: ['cucumber', 'salmon'], seats: 4, laps: 3, tolerance: 0.025, stackBonus: 0.06 })
    const grown = setupOf(grownSushi())
    expect(grown).toMatchObject({ kinds: KINDS, seats: 6, laps: 4, stackBonus: 0.1 })
    expect(grown.tolerance).toBeCloseTo(0.035)
  })
})

describe('the house for sale', () => {
  const knowing = (recipes: number, coins = BISTRO_HOUSE.price + 20) => {
    const save = { ...newSave(), coins }
    RECIPE_IDS.forEach((r, i) => { save.recipes[r].owned = i < recipes })
    return save
  }
  it('appears with half of the recipes known', () => {
    expect(BISTRO_HOUSE.recipes).toBe(RECIPE_IDS.length / 2)
    expect([3, 4, 8].map(n => seesStreet(knowing(n)))).toEqual([false, true, true])
    expect(buyBistro(knowing(3))).toBe(false)
  })
  it('is paid once from the burger bar and takes the player to a new bistro', () => {
    const save = knowing(4)
    expect(buyBistro(save)).toBe(true)
    expect(save).toMatchObject({ coins: 20, venue: 'bistro', bistro: newBistro() })
    save.coins = 9000
    save.bistro!.coins = 77
    expect([canBuyBistro(save), buyBistro(save)]).toEqual([false, false])
    expect([save.coins, save.bistro!.coins]).toEqual([9000, 77])
  })
  it('stays closed without enough coins', () => {
    const save = knowing(8, BISTRO_HOUSE.price - 1)
    expect(buyBistro(save)).toBe(false)
    expect(save).toEqual(knowing(8, BISTRO_HOUSE.price - 1))
  })
  it('lets the player go there and back, leaves both purses alone and remembers the place', () => {
    const save = both()
    expect(goTo(save, 'burgers')).toBe(false)
    expect(goTo(save, 'bistro')).toBe(true)
    expect(reload(save)).toEqual({ ...both(), venue: 'bistro' })
    expect(goTo(save, 'burgers')).toBe(true)
    expect(save).toEqual(both())
  })
  it('never leads to a bistro that is not open', () => {
    const save = knowing(8)
    expect(goTo(save, 'bistro')).toBe(false)
    for (const venue of ['bistro', 'moon', 5]) expect(reload({ ...save, venue })!.venue).toBe('burgers')
  })
})

describe('the third house', () => {
  const { price } = SUSHI_HOUSE
  /** Every dish of the bistro known, with these coins in the two purses. */
  const rich = (burgers: number, bistro: number): Save => { const save = both(); save.coins = burgers; save.bistro!.coins = bistro; return save }

  it('appears once the player has the bistro and knows all of its dishes', () => {
    const save = both()
    expect(DISH_IDS.length).toBe(4)
    for (let n = 2; n <= 4; n++) {
      save.bistro!.recipes = DISH_IDS.slice(0, n)
      expect(seesSushiHouse(save)).toBe(n === 4)
    }
    expect(seesSushiHouse({ ...newSave(), coins: 99999 })).toBe(false)
    const early = rich(99999, 99999)
    early.bistro!.recipes = DISH_IDS.slice(0, 3)
    const before = structuredClone(early)
    expect([sushiHouseBill(early), buySushiBar(early)]).toEqual([null, false])
    expect(early).toEqual(before)
  })
  it('shows as bought to whoever opened the sushi bar before, even without all the dishes', () => {
    const save = three()
    save.bistro!.recipes = DISH_IDS.slice(0, 2)
    expect([seesSushiHouse(save), sushiHouseBill(save)]).toEqual([true, null])
  })
  it('takes the burger bar’s coins first and the rest from the bistro', () => {
    expect(sushiHouseBill(rich(6640, 3600))).toEqual({ burgers: 6640, bistro: 2360 })
    expect(sushiHouseBill(rich(price + 5, 3600))).toEqual({ burgers: price, bistro: 0 })
    expect(sushiHouseBill(rich(0, price))).toEqual({ burgers: 0, bistro: price })
  })
  it('takes the player to a new sushi bar with its record and changes nothing else but the two purses', () => {
    const save = rich(6640, 3600), before = structuredClone(save)
    expect(buySushiBar(save)).toBe(true)
    expect(save.sushi).toEqual({ ...newSushi(), gramophone: 'festival', playing: 'festival' })
    expect({ ...save, sushi: null }).toEqual({ ...before, records: [...before.records, 'festival'], venue: 'sushi', coins: 0, bistro: { ...before.bistro, coins: 1240 } })
    expect(reload(save)).toEqual(save)
  })
  it('cannot be bought twice', () => {
    const save = rich(price * 3, price * 3)
    expect(buySushiBar(save)).toBe(true)
    save.sushi!.coins = 77
    const before = structuredClone(save)
    expect([sushiHouseBill(save), buySushiBar(save)]).toEqual([null, false])
    expect(save).toEqual(before)
  })
  it('stays closed when both purses together are a coin short', () => {
    const save = rich(6640, price - 6640 - 1), before = structuredClone(save)
    expect(buySushiBar(save)).toBe(false)
    expect(save).toEqual(before)
    save.bistro!.coins++
    expect(buySushiBar(save)).toBe(true)
    expect([save.coins, save.bistro!.coins]).toEqual([0, 0])
  })
  it('leaves nobody stuck: with both purses and shelves empty, the neighbour helps in both venues', () => {
    const save = rich(price - 1000, 1000), bistro = save.bistro!
    for (const i in save.stock) save.stock[i as keyof typeof save.stock] = 0
    for (const i in bistro.stock) bistro.stock[i as keyof typeof bistro.stock] = 0
    expect(buySushiBar(save)).toBe(true)
    const rest = new SoloBreak(save, () => {})
    expect(rest.gift).toBeGreaterThan(0)
    expect([canOpen(save), rest.act({ do: 'portions', recipe: 'burger' }), canOpen(save)]).toEqual([false, true, true])
    expect(rescueBistro(bistro)).toBeGreaterThan(0)
    expect(canOpenBistro(bistro)).toBe(false)
    expect(buyDishPortions(bistro, 'salmon', 5)).toBe(true)
    expect(canOpenBistro(bistro)).toBe(true)
  })
  it('joins all three venues by the street', () => {
    const save = three()
    for (const venue of ['sushi', 'burgers', 'bistro', 'sushi', 'bistro', 'burgers'] as const) {
      expect(goTo(save, venue)).toBe(true)
      expect(reload(save)).toEqual({ ...three(), venue })
    }
  })
  it('is not there for two players, whatever their file says', () => {
    const shared = found({ name: 'A', look: newSave().look }), save = rich(99999, 99999)
    const read = parseShared(JSON.stringify({ ...shared, save }))!.save
    expect([seesSushiHouse(read), buySushiBar(read), read.sushi]).toEqual([false, false, null])
  })
})

describe('the fourth house', () => {
  const { price } = PAPILLOTE_HOUSE
  /** Every kind of sushi known, with these coins in the three purses. */
  const rich = (burgers: number, bistro: number, sushi: number): Save => {
    const save = three()
    save.coins = burgers
    save.bistro!.coins = bistro
    save.sushi!.coins = sushi
    return save
  }
  const purses = (s: Save) => [s.coins, s.bistro!.coins, s.sushi!.coins]

  it('costs 12,000 and appears once the player knows all five kinds of sushi', () => {
    expect([price, KINDS.length]).toEqual([12000, 5])
    for (let n = 2; n <= 5; n++) {
      const save = rich(99999, 99999, 99999)
      save.sushi!.kinds = KINDS.slice(0, n)
      const before = structuredClone(save)
      expect(seesPapilloteHouse(save)).toBe(n === 5)
      expect(papilloteHouseBill(save) !== null).toBe(n === 5)
      if (n === 5) continue
      expect(buyPapillote(save)).toBe(false)
      expect(save).toEqual(before)
    }
    for (const early of [{ ...newSave(), coins: 99999 }, { ...both(), coins: 99999 }]) expect([seesPapilloteHouse(early), papilloteHouseBill(early), buyPapillote(early), early.papillote]).toEqual([false, null, false, null])
  })
  it('takes coins from the purses in the order the venues opened', () => {
    expect(papilloteHouseBill(rich(6240, 4310, 7155))).toEqual({ burgers: 6240, bistro: 4310, sushi: 1450 })
    expect(papilloteHouseBill(rich(6240, 9000, 7155))).toEqual({ burgers: 6240, bistro: 5760, sushi: 0 })
    expect(papilloteHouseBill(rich(price + 5, 4310, 7155))).toEqual({ burgers: price, bistro: 0, sushi: 0 })
    expect(papilloteHouseBill(rich(0, 0, price))).toEqual({ burgers: 0, bistro: 0, sushi: price })
  })
  it('takes the player to a new Papillote with its record and changes nothing else but the three purses', () => {
    const save = rich(6240, 4310, 7155), before = structuredClone(save)
    expect(buyPapillote(save)).toBe(true)
    expect(save.papillote).toEqual({ ...newPapillote(), gramophone: 'round', playing: 'round' })
    expect({ ...save, papillote: null }).toEqual({
      ...before, records: [...before.records, 'round'], venue: 'papillote', coins: 0, bistro: { ...before.bistro, coins: 0 }, sushi: { ...before.sushi, coins: 5705 },
    })
    expect(reload(save)).toEqual(save)
  })
  it('cannot be bought twice', () => {
    const save = rich(price * 3, price * 3, price * 3)
    expect(buyPapillote(save)).toBe(true)
    expect(purses(save)).toEqual([price * 2, price * 3, price * 3])
    save.papillote!.coins = 77
    const before = structuredClone(save)
    expect([seesPapilloteHouse(save), papilloteHouseBill(save), buyPapillote(save)]).toEqual([true, null, false])
    expect(save).toEqual(before)
  })
  it('takes nothing when all three purses together are a coin short', () => {
    const save = rich(6240, 4310, price - 6240 - 4310 - 1), before = structuredClone(save)
    expect([seesPapilloteHouse(save), papilloteHouseBill(save), buyPapillote(save)]).toEqual([true, null, false])
    expect(save).toEqual(before)
    save.sushi!.coins++
    expect(buyPapillote(save)).toBe(true)
    expect(purses(save)).toEqual([0, 0, 0])
  })
  it('leaves nobody stuck in the sushi bar with an empty purse and shelves', () => {
    const save = rich(0, 0, price), sushi = save.sushi!
    for (const i in sushi.stock) sushi.stock[i as keyof typeof sushi.stock] = 0
    expect(buyPapillote(save)).toBe(true)
    expect([canOpenSushi(sushi), rescueSushi(sushi) > 0, sushi.coins > 0]).toEqual([false, true, true])
  })
  it('joins all four venues by the street', () => {
    const save = rich(price, 0, 0)
    buyPapillote(save)
    const bought = structuredClone(save)
    for (const from of openVenues(save)) for (const to of openVenues(save)) {
      save.venue = from
      expect(goTo(save, to)).toBe(from !== to)
      expect(reload(save)).toEqual({ ...bought, venue: to })
    }
  })
  it('is not there for two players, whatever their file says', () => {
    const shared = found({ name: 'A', look: newSave().look })
    const read = parseShared(JSON.stringify({ ...shared, save: rich(99999, 99999, 99999) }))!.save
    expect([seesPapilloteHouse(read), buyPapillote(read), read.papillote]).toEqual([false, false, null])
  })
})

describe('the purse of the bistro', () => {
  it('gets the takings only when the shift ends, and the burger bar gets nothing', () => {
    const save = both(), s = new BistroShift(save.bistro!, seeded(1))
    s.tick(0.05)
    s.coins = 60
    s.timeLeft = 0
    expect(save).toEqual(both())
    s.tick(0)
    s.tick(0)
    expect(save.bistro).toMatchObject({ coins: 183, shifts: 5 })
    expect(burgers(save)).toEqual(burgers(both()))
  })
  it('pays for a record played in both venues, each remembering its own choice', () => {
    const save = both(), bistro = save.bistro!
    expect(buyRecord(save, 'bossa', bistro)).toBe(false)
    bistro.coins = RECORDS.bossa.price!
    expect(buyRecord(save, 'bossa', bistro)).toBe(true)
    expect([save.coins, bistro.coins]).toEqual([700, 0])
    expect(chooseRecord(save, 'bossa')).toBe(true)
    expect(chooseRecord(save, 'swing', bistro)).toBe(true)
    expect([nextRecord(save), nextRecord(save, Math.random, bistro)]).toEqual(['bossa', 'swing'])
    expect(reload(save)).toEqual(save)
  })
})

it('the records of the bistro are not for sale without it, its own never is, and a bistro opened before it had one plays it', () => {
  const save = { ...newSave(), coins: 9999 }
  expect([buyRecord(save, 'valse'), chooseRecord(save, 'valse')]).toEqual([false, false])
  expect(reload({ ...save, records: ['tiptoe', 'valse'], gramophone: 'valse' })).toMatchObject({ records: ['tiptoe'], gramophone: 'tiptoe' })
  const open: Save = { ...both(), coins: 9999 }
  expect([buyRecord(save, 'tango'), buyRecord(open, 'tango'), open.records.includes('tango')]).toEqual([false, true, true])
  expect(reload(open)).toEqual(open)
  expect(reload({ ...open, bistro: null })!.records).toEqual(['tiptoe', 'swing'])
  const silent = { ...both(), records: ['tiptoe'], bistro: { ...both().bistro, gramophone: 'tiptoe', playing: 'tiptoe' } }
  expect(reload(silent)).toMatchObject({ records: ['tiptoe', 'valse'], bistro: { gramophone: 'valse', playing: 'valse' } })
})

describe('the records of the sushi bar', () => {
  const OWN = ['festival', 'sticks', 'train'] as const
  it('stay out of sight and out of reach until it opens', () => {
    for (const save of [{ ...newSave(), coins: 9999 }, { ...both(), coins: 9999 }] as Save[]) {
      const before = structuredClone(save)
      for (const r of OWN) expect([offersRecord(save, r), buyRecord(save, r), chooseRecord(save, r)]).toEqual([false, false, false])
      expect(save).toEqual(before)
    }
    const forged = { ...both(), records: [...both().records, ...OWN], gramophone: 'sticks', playing: 'train' }
    expect(reload(forged)).toEqual({ ...both(), gramophone: 'tiptoe', playing: 'tiptoe' })
  })
  it('two are for sale and one comes with it for free', () => {
    const save = both()
    openSushi(save)
    openSushi(save)
    expect(save.records).toEqual([...both().records, 'festival'])
    expect(nextRecord(save, Math.random, save.sushi!)).toBe('festival')
    save.records = both().records
    save.sushi!.coins = 9999
    expect([OWN.every(r => offersRecord(save, r)), buyRecord(save, 'festival', save.sushi!), save.sushi!.coins]).toEqual([true, false, 9999])
    expect([buyRecord(save, 'train', save.sushi!), buyRecord(save, 'sticks', save.sushi!)]).toEqual([true, true])
    expect(save.sushi!.coins).toBe(9999 - RECORDS.sticks.price! - RECORDS.train.price!)
  })
  it('play in every venue, as the others play in the sushi bar', () => {
    const save = three()
    save.records = [...save.records, 'sticks']
    for (const at of [save, save.bistro!, save.sushi!]) for (const r of save.records) {
      expect(chooseRecord(save, r, at)).toBe(true)
      expect(nextRecord(save, Math.random, at)).toBe(r)
    }
    expect([save.gramophone, save.bistro!.gramophone, save.sushi!.gramophone]).toEqual(['sticks', 'sticks', 'sticks'])
    expect(reload(save)).toEqual(save)
  })
  it('reach a sushi bar opened before it had music, and leave the other gramophones alone', () => {
    const silent = { ...three(), records: both().records }
    expect(reload(silent)).toEqual({ ...three(), sushi: { ...three().sushi, gramophone: 'festival', playing: 'festival' } })
  })
  it('are all free for two players, also in a restaurant from before that', () => {
    const shared = found({ name: 'A', look: newSave().look })
    expect(shared.save.records).toEqual(RECORD_IDS)
    const old = { ...shared, save: { ...shared.save, coins: 50, records: ['tiptoe', 'swing'], gramophone: 'swing', playing: 'swing' } }
    const { save } = parseShared(JSON.stringify(old))!
    expect(save).toMatchObject({ records: RECORD_IDS, gramophone: 'swing', playing: 'swing' })
    for (const r of RECORD_IDS) {
      expect(new SoloBreak(save, () => {}).act({ do: 'play', record: r })).toBe(true)
      expect(readCopy({ ...shared, save })!.save).toMatchObject({ gramophone: r, playing: r, coins: 50, bistro: null, sushi: null })
    }
    // Free music stays in the shared restaurant.
    expect(newSave().records).toEqual(['tiptoe'])
  })
})

it('a shared restaurant has no other venue, whatever its file or the other browser says', () => {
  const shared = found({ name: 'A', look: newSave().look })
  expect(shared.save.bistro).toBeNull()
  const forged = { ...shared, save: { ...shared.save, records: ['tiptoe', 'valse', 'tango'], bistro: grownBistro(), sushi: grownSushi(), venue: 'sushi' } }
  expect(parseShared(JSON.stringify(forged))).toEqual(shared)
  expect(readCopy(forged)!.save).toMatchObject({ bistro: null, sushi: null, venue: 'burgers' })
})
