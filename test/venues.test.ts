import { describe, expect, it } from 'vitest'
import { BISTRO_UPGRADES, DISH_IDS } from '../src/bistro/content'
import { buyDishPortions, canOpenBistro, grownBistro, newBistro, rescueBistro } from '../src/bistro/save'
import { BistroShift } from '../src/bistro/shift'
import { applyAction, canOpen, SoloBreak } from '../src/game/break'
import { BISTRO_HOUSE, PAPILLOTE_HOUSE, RECIPE_IDS, RECORD_IDS, RECORDS, SUSHI_HOUSE } from '../src/game/content'
import { masteryOf } from '../src/game/mastery'
import { buyBistro, buyPapillote, buyRecord, buySushiBar, canBuyBistro, chooseRecord, goTo, newBurgers, newLook, newSave, nextRecord, offersRecord, openBistro, openSushi, openVenues, papilloteHouseBill, parseSave, seesPapilloteHouse, seesStreet, seesSushiHouse, sushiHouseBill, type Burgers, type Save, type Venue } from '../src/game/save'
import { found, parseShared, readCopy } from '../src/net/shared'
import { KINDS, SUSHI_UPGRADES } from '../src/sushi/content'
import { newPapillote } from '../src/papillote/save'
import { canOpenSushi, grownSushi, newSushi, rescueSushi, setupOf } from '../src/sushi/save'
import { SushiShift } from '../src/sushi/shift'
import { version3, withPlayer, withVenues } from './games'
import { seeded } from './seeded'

/** A game well under way in both venues. */
function both(): Save {
  const save = withPlayer(newSave(), { name: 'Jana', records: ['tiptoe', 'swing', 'valse'] })
  Object.assign(save.venues.burgers, { coins: 700, shifts: 21, cooks: ['fries', null] })
  save.venues.bistro = { ...grownBistro(), coins: 123, shifts: 4, gramophone: 'mix', playing: 'swing' }
  return save
}
/** A game with the sushi bar as well. */
function three(): Save {
  const save = both()
  save.player.records = [...save.player.records, 'festival']
  save.venues.sushi = { ...grownSushi(), coins: 456, shifts: 2, gramophone: 'swing', playing: 'swing' }
  return save
}
const reload = (save: unknown) => parseSave(JSON.stringify(save))
/** The burger bar and the player, without the bistro. */
const burgers = (s: Save) => withVenues(s, { bistro: null })
/** The three purses of the older venues. */
const fill = (s: Save, coins: Partial<Record<Venue, number>>) => { for (const v of openVenues(s)) if (v in coins) s.venues[v]!.coins = coins[v]!; return s }
const purses = ({ venues: { burgers, bistro, sushi } }: Save) => [burgers.coins, bistro!.coins, sushi!.coins]

describe('a saved game with two venues', () => {
  it('survives storing, export and import', () => {
    expect(reload(both())).toEqual(both())
  })
  it('reads every older version as a burger bar just as the player left it', () => {
    const { bistro: _, sushi: _s, papillote: _pa, ...published } = version3(withPlayer(burgers(both()), { records: ['tiptoe', 'swing'] }))
    expect(reload(published)).toEqual(withPlayer(burgers(both()), { records: ['tiptoe', 'swing'] }))
    const { cooks: _c, records: _r, gramophone: _g, playing: _p, ...older } = published
    expect(reload({ ...older, version: 1 })).toMatchObject({ player: { name: 'Jana', records: ['tiptoe'] }, venues: { burgers: { coins: 700, shifts: 21, cooks: [] }, bistro: null } })
    expect(reload({ ...older, version: 2, coins: 9800 })).toMatchObject({ version: 4, venues: { burgers: { coins: 700, shifts: 21 } } })
  })
  it('drops René hired in the burger bar during testing', () => {
    for (const waiter of ['working', 'off', null]) expect(reload({ ...version3(both()), waiter })).toEqual(both())
  })
  it('repairs a damaged or forged bistro and leaves the burger bar alone', () => {
    for (const bistro of [null, 'x', 7, true, []]) expect(reload(withVenues(both(), { bistro }))).toEqual(withPlayer(burgers(both()), { records: ['tiptoe', 'swing'] }))
    const forged = {
      coins: -5, shifts: 'x', stock: { salmon: 2.7, patty: 9, pear: null, dill: -1 }, recipes: ['burger', 'pear', 'pear', { x: 1 }],
      upgrades: { oven: 99, table: -1, tray: '1', helipad: 3 }, stars: { salmon: { tier: 4, unlocked: 3, progress: 2 }, pear: { tier: 9, unlocked: 'x' }, vegetables: null, burger: 7 }, gramophone: 'bossa', playing: 'bossa', cooks: ['burger'],
    }
    const save = reload(withVenues(both(), { bistro: forged }))!, empty = Object.fromEntries(Object.keys(newBistro().stock).map(i => [i, 0]))
    expect(save.venues.bistro).toEqual({
      coins: 0, shifts: 0, stock: { ...empty, salmon: 2 }, recipes: ['salmon', 'vegetables', 'pear'],
      stars: { ...masteryOf(DISH_IDS), salmon: { tier: 3, unlocked: 3, progress: 2 } },
      upgrades: { oven: BISTRO_UPGRADES.oven.length, table: 0, tray: 0, pass: 0 }, gramophone: 'valse', playing: 'valse',
    })
    expect(burgers(save)).toEqual(burgers(both()))
    expect(reload(withVenues(both(), { bistro: { stock: 5, recipes: 'x', upgrades: null } }))!.venues.bistro).toMatchObject({ coins: 0, recipes: ['salmon', 'vegetables'] })
  })
  it('opens the bistro from scratch, and only once', () => {
    const save = withPlayer(burgers(both()), { records: ['tiptoe', 'swing'] })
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
    const { sushi: _, papillote: _p, ...published } = version3(both())
    expect(reload(published)).toEqual(both())
    expect(reload({ ...published, venue: 'sushi' })!.venue).toBe('burgers')
  })
  it('repairs a damaged or forged sushi bar and leaves the other venues alone', () => {
    for (const sushi of [null, 'x', 7, true, []]) expect(reload(withVenues(both(), { sushi }))).toEqual(both())
    const forged = {
      coins: -5, shifts: 'x', stock: { rice: 2.7, patty: 9, tuna: null, nori: -1 }, kinds: ['tuna', 'tuna', 'burger', { x: 1 }],
      upgrades: { cat: 99, belt: 2, stools: -1, covers: '1', helipad: 3 }, stars: { tuna: { tier: 0, unlocked: 99, progress: -1 }, salmon: 'x' }, gramophone: 'bossa', playing: 'moon',
    }
    const empty = Object.fromEntries(Object.keys(newSushi().stock).map(i => [i, 0]))
    expect(reload(withVenues(both(), { sushi: forged }))).toEqual(withVenues(withPlayer(both(), { records: [...both().player.records, 'festival'] }), { sushi: {
      coins: 0, shifts: 0, stock: { ...empty, rice: 2 }, kinds: ['cucumber', 'salmon', 'tuna'],
      stars: { ...masteryOf(KINDS), tuna: { tier: 1, unlocked: 4, progress: 0 } },
      upgrades: { cat: SUSHI_UPGRADES.cat.length, stools: 0, covers: 0, knife: 0 }, gramophone: 'festival', playing: 'festival',
    } }))
    expect(reload(withVenues(both(), { sushi: { stock: 5, kinds: 'x', upgrades: null } }))!.venues.sushi).toMatchObject({ coins: 0, kinds: ['cucumber', 'salmon'] })
  })
  it('opens from scratch, only once and only for somebody with a bistro', () => {
    const save = both()
    expect(openVenues(save)).toEqual(['burgers', 'bistro'])
    expect(goTo(save, 'sushi')).toBe(false)
    expect(openSushi(save)).toMatchObject(newSushi())
    openSushi(save)!.coins = 77
    expect(openSushi(save)!.coins).toBe(77)
    expect(withVenues(save, { sushi: null })).toEqual(withPlayer(both(), { records: [...both().player.records, 'festival'] }))
    expect(openVenues(save)).toEqual(['burgers', 'bistro', 'sushi'])
    const early = newSave()
    expect([openSushi(early), early]).toEqual([null, newSave()])
    expect(reload({ ...burgers(three()), venue: 'sushi' })).toMatchObject({ venues: { bistro: null, sushi: null }, venue: 'burgers' })
  })
  it('has its own purse and gramophone, and the player can go to any open venue', () => {
    const save = three(), { burgers, bistro, sushi } = save.venues
    sushi!.coins = RECORDS.bossa.price!
    expect(buyRecord(save, 'bossa', sushi!)).toBe(true)
    expect(purses(save)).toEqual([700, 123, 0])
    expect([burgers, bistro!, sushi!].map(v => v.gramophone)).toEqual(['tiptoe', 'mix', 'bossa'])
    expect(buyRecord(save, 'tango', sushi!)).toBe(false)
    expect([goTo(save, 'sushi'), goTo(save, 'sushi'), goTo(save, 'bistro'), goTo(save, 'burgers')]).toEqual([true, false, true, true])
  })
  it('gets the takings only when the shift ends, and no other venue gets anything', () => {
    const save = three(), s = new SushiShift(save.venues.sushi!, seeded(1))
    s.tick(0.05)
    s.coins = 60
    expect(s.purse).toBe(516)
    s.timeLeft = 0
    expect(save).toEqual(three())
    s.tick(0)
    s.tick(0)
    expect(save).toEqual(withVenues(three(), { sushi: { ...three().venues.sushi, coins: 516, shifts: 3 } }))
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
    const save = fill(newSave(), { burgers: coins })
    RECIPE_IDS.forEach((r, i) => { save.venues.burgers.recipes[r].owned = i < recipes })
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
    expect(save).toMatchObject({ venue: 'bistro', venues: { burgers: { coins: 20 }, bistro: newBistro() } })
    fill(save, { burgers: 9000, bistro: 77 })
    expect([canBuyBistro(save), buyBistro(save)]).toEqual([false, false])
    expect([save.venues.burgers.coins, save.venues.bistro!.coins]).toEqual([9000, 77])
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
  const rich = (burgers: number, bistro: number) => fill(both(), { burgers, bistro })

  it('appears once the player has the bistro and knows all of its dishes', () => {
    const save = both()
    expect(DISH_IDS.length).toBe(4)
    for (let n = 2; n <= 4; n++) {
      save.venues.bistro!.recipes = DISH_IDS.slice(0, n)
      expect(seesSushiHouse(save)).toBe(n === 4)
    }
    expect(seesSushiHouse(fill(newSave(), { burgers: 99999 }))).toBe(false)
    const early = rich(99999, 99999)
    early.venues.bistro!.recipes = DISH_IDS.slice(0, 3)
    const before = structuredClone(early)
    expect([sushiHouseBill(early), buySushiBar(early)]).toEqual([null, false])
    expect(early).toEqual(before)
  })
  it('shows as bought to whoever opened the sushi bar before, even without all the dishes', () => {
    const save = three()
    save.venues.bistro!.recipes = DISH_IDS.slice(0, 2)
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
    expect(save.venues.sushi).toEqual({ ...newSushi(), gramophone: 'festival', playing: 'festival' })
    expect(withVenues(save, { sushi: null })).toEqual(fill({ ...withPlayer(before, { records: [...before.player.records, 'festival'] }), venue: 'sushi' }, { burgers: 0, bistro: 1240 }))
    expect(reload(save)).toEqual(save)
  })
  it('cannot be bought twice', () => {
    const save = rich(price * 3, price * 3)
    expect(buySushiBar(save)).toBe(true)
    save.venues.sushi!.coins = 77
    const before = structuredClone(save)
    expect([sushiHouseBill(save), buySushiBar(save)]).toEqual([null, false])
    expect(save).toEqual(before)
  })
  it('stays closed when both purses together are a coin short', () => {
    const save = rich(6640, price - 6640 - 1), before = structuredClone(save)
    expect(buySushiBar(save)).toBe(false)
    expect(save).toEqual(before)
    save.venues.bistro!.coins++
    expect(buySushiBar(save)).toBe(true)
    expect([save.venues.burgers.coins, save.venues.bistro!.coins]).toEqual([0, 0])
  })
  it('leaves nobody stuck: with both purses and shelves empty, the neighbour helps in both venues', () => {
    const save = rich(price - 1000, 1000), { burgers } = save.venues, bistro = save.venues.bistro!
    for (const i in burgers.stock) burgers.stock[i as keyof typeof burgers.stock] = 0
    for (const i in bistro.stock) bistro.stock[i as keyof typeof bistro.stock] = 0
    expect(buySushiBar(save)).toBe(true)
    const rest = new SoloBreak(save, () => {})
    expect(rest.gift).toBeGreaterThan(0)
    expect([canOpen(burgers), rest.act({ do: 'portions', recipe: 'burger' }), canOpen(burgers)]).toEqual([false, true, true])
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
})

describe('the fourth house', () => {
  const { price } = PAPILLOTE_HOUSE
  /** Every kind of sushi known, with these coins in the three purses. */
  const rich = (burgers: number, bistro: number, sushi: number) => fill(three(), { burgers, bistro, sushi })

  it('costs 12,000 and appears once the player knows all five kinds of sushi', () => {
    expect([price, KINDS.length]).toEqual([12000, 5])
    for (let n = 2; n <= 5; n++) {
      const save = rich(99999, 99999, 99999)
      save.venues.sushi!.kinds = KINDS.slice(0, n)
      const before = structuredClone(save)
      expect(seesPapilloteHouse(save)).toBe(n === 5)
      expect(papilloteHouseBill(save) !== null).toBe(n === 5)
      if (n === 5) continue
      expect(buyPapillote(save)).toBe(false)
      expect(save).toEqual(before)
    }
    for (const early of [newSave(), both()].map(s => fill(s, { burgers: 99999 }))) expect([seesPapilloteHouse(early), papilloteHouseBill(early), buyPapillote(early), early.venues.papillote]).toEqual([false, null, false, null])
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
    expect(save.venues.papillote).toEqual({ ...newPapillote(), gramophone: 'round', playing: 'round' })
    expect(withVenues(save, { papillote: null }))
      .toEqual(fill({ ...withPlayer(before, { records: [...before.player.records, 'round'] }), venue: 'papillote' }, { burgers: 0, bistro: 0, sushi: 5705 }))
    expect(reload(save)).toEqual(save)
  })
  it('cannot be bought twice', () => {
    const save = rich(price * 3, price * 3, price * 3)
    expect(buyPapillote(save)).toBe(true)
    expect(purses(save)).toEqual([price * 2, price * 3, price * 3])
    save.venues.papillote!.coins = 77
    const before = structuredClone(save)
    expect([seesPapilloteHouse(save), papilloteHouseBill(save), buyPapillote(save)]).toEqual([true, null, false])
    expect(save).toEqual(before)
  })
  it('takes nothing when all three purses together are a coin short', () => {
    const save = rich(6240, 4310, price - 6240 - 4310 - 1), before = structuredClone(save)
    expect([seesPapilloteHouse(save), papilloteHouseBill(save), buyPapillote(save)]).toEqual([true, null, false])
    expect(save).toEqual(before)
    save.venues.sushi!.coins++
    expect(buyPapillote(save)).toBe(true)
    expect(purses(save)).toEqual([0, 0, 0])
  })
  it('leaves nobody stuck in the sushi bar with an empty purse and shelves', () => {
    const save = rich(0, 0, price), sushi = save.venues.sushi!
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
})

describe('the purse of the bistro', () => {
  it('gets the takings only when the shift ends, and the burger bar gets nothing', () => {
    const save = both(), s = new BistroShift(save.venues.bistro!, seeded(1))
    s.tick(0.05)
    s.coins = 60
    s.timeLeft = 0
    expect(save).toEqual(both())
    s.tick(0)
    s.tick(0)
    expect(save.venues.bistro).toMatchObject({ coins: 183, shifts: 5 })
    expect(burgers(save)).toEqual(burgers(both()))
  })
  it('pays for a record played in both venues, each remembering its own choice', () => {
    const save = both(), { player, venues: { burgers } } = save, bistro = save.venues.bistro!
    expect(buyRecord(save, 'bossa', bistro)).toBe(false)
    bistro.coins = RECORDS.bossa.price!
    expect(buyRecord(save, 'bossa', bistro)).toBe(true)
    expect([burgers.coins, bistro.coins]).toEqual([700, 0])
    expect(chooseRecord(player.records, 'bossa', burgers)).toBe(true)
    expect(chooseRecord(player.records, 'swing', bistro)).toBe(true)
    expect([nextRecord(player.records, burgers), nextRecord(player.records, bistro)]).toEqual(['bossa', 'swing'])
    expect(reload(save)).toEqual(save)
  })
})

it('the records of the bistro are not for sale without it, its own never is, and a bistro opened before it had one plays it', () => {
  const save = fill(newSave(), { burgers: 9999 }), at = save.venues.burgers
  expect([buyRecord(save, 'valse', at), chooseRecord(save.player.records, 'valse', at)]).toEqual([false, false])
  const forged = withVenues(withPlayer(save, { records: ['tiptoe', 'valse'] }), { burgers: { ...at, gramophone: 'valse' } })
  expect(reload(forged)).toMatchObject({ player: { records: ['tiptoe'] }, venues: { burgers: { gramophone: 'tiptoe' } } })
  const open = fill(both(), { burgers: 9999 })
  expect([buyRecord(save, 'tango', at), buyRecord(open, 'tango', open.venues.burgers), open.player.records.includes('tango')]).toEqual([false, true, true])
  expect(reload(open)).toEqual(open)
  expect(reload(burgers(open))!.player.records).toEqual(['tiptoe', 'swing'])
  const old = version3(both()), silent = { ...old, records: ['tiptoe'], bistro: { ...old.bistro, gramophone: 'tiptoe', playing: 'tiptoe' } }
  expect(reload(silent)).toMatchObject({ player: { records: ['tiptoe', 'valse'] }, venues: { bistro: { gramophone: 'valse', playing: 'valse' } } })
})

describe('the records of the sushi bar', () => {
  const OWN = ['festival', 'sticks', 'train'] as const
  it('stay out of sight and out of reach until it opens', () => {
    for (const save of [newSave(), both()].map(s => fill(s, { burgers: 9999 }))) {
      const before = structuredClone(save), at = save.venues.burgers
      for (const r of OWN) expect([offersRecord(save, r), buyRecord(save, r, at), chooseRecord(save.player.records, r, at)]).toEqual([false, false, false])
      expect(save).toEqual(before)
    }
    const forged = withPlayer(both(), { records: [...both().player.records, ...OWN] })
    Object.assign(forged.venues.burgers, { gramophone: 'sticks', playing: 'train' })
    expect(reload(forged)).toEqual(both())
  })
  it('two are for sale and one comes with it for free', () => {
    const save = both()
    openSushi(save)
    openSushi(save)
    expect(save.player.records).toEqual([...both().player.records, 'festival'])
    expect(nextRecord(save.player.records, save.venues.sushi!)).toBe('festival')
    save.player.records = both().player.records
    save.venues.sushi!.coins = 9999
    expect([OWN.every(r => offersRecord(save, r)), buyRecord(save, 'festival', save.venues.sushi!), save.venues.sushi!.coins]).toEqual([true, false, 9999])
    expect([buyRecord(save, 'train', save.venues.sushi!), buyRecord(save, 'sticks', save.venues.sushi!)]).toEqual([true, true])
    expect(save.venues.sushi!.coins).toBe(9999 - RECORDS.sticks.price! - RECORDS.train.price!)
  })
  it('play in every venue, as the others play in the sushi bar', () => {
    const save = three()
    save.player.records = [...save.player.records, 'sticks']
    for (const at of [save.venues.burgers, save.venues.bistro!, save.venues.sushi!]) for (const r of save.player.records) {
      expect(chooseRecord(save.player.records, r, at)).toBe(true)
      expect(nextRecord(save.player.records, at)).toBe(r)
    }
    expect([save.venues.burgers, save.venues.bistro!, save.venues.sushi!].map(v => v.gramophone)).toEqual(['sticks', 'sticks', 'sticks'])
    expect(reload(save)).toEqual(save)
  })
  it('reach a sushi bar opened before it had music, and leave the other gramophones alone', () => {
    const silent = { ...version3(three()), records: both().player.records }
    expect(reload(silent)).toEqual(withVenues(three(), { sushi: { ...three().venues.sushi, gramophone: 'festival', playing: 'festival' } }))
  })
  it('are all free for two players, also in a restaurant from before that', () => {
    const shared = found({ name: 'A', look: newLook() }), burgers: Burgers = { ...shared.burgers, coins: 50, gramophone: 'swing', playing: 'swing' }
    const old = { ...shared, version: undefined, save: { version: 3, ...burgers, records: ['tiptoe', 'swing'] } }
    expect(parseShared(JSON.stringify(old))!.burgers).toEqual(burgers)
    for (const r of RECORD_IDS) {
      expect(applyAction(burgers, { do: 'play', record: r }, RECORD_IDS)).toBe(true)
      expect(readCopy({ ...shared, burgers })!.burgers).toEqual({ ...burgers, gramophone: r, playing: r })
    }
    // Free music stays in the shared restaurant.
    expect(newSave().player.records).toEqual(['tiptoe'])
  })
})

it('a shared restaurant is a burger bar and nothing else, whatever its file or the other browser says', () => {
  const shared = found({ name: 'A', look: newLook() }), more = { player: newSave().player, venue: 'sushi', venues: three().venues }
  expect(shared.burgers).toEqual({ ...newBurgers(), stock: shared.burgers.stock })
  expect(parseShared(JSON.stringify({ ...shared, ...more }))).toEqual(shared)
  const old = { ...shared, version: undefined, save: { ...version3(three()), ...shared.burgers, venue: 'sushi' } }
  expect(parseShared(JSON.stringify(old))).toEqual(shared)
  expect(readCopy(old)).toEqual({ burgers: shared.burgers, tiers: [{}, {}], changes: 0 })
})
