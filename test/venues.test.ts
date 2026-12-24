import { describe, expect, it } from 'vitest'
import { BISTRO_UPGRADES } from '../src/bistro/content'
import { grownBistro, newBistro } from '../src/bistro/save'
import { BistroShift } from '../src/bistro/shift'
import { BISTRO_HOUSE, RECIPE_IDS, RECORDS } from '../src/game/content'
import { buyBistro, buyRecord, canBuyBistro, chooseRecord, goTo, newSave, nextRecord, openBistro, parseSave, seesStreet, type Save } from '../src/game/save'
import { found, parseShared, readCopy } from '../src/net/shared'
import { seeded } from './seeded'

/** A game well under way in both venues. */
function both(): Save {
  const save = { ...newSave(), name: 'Jana', coins: 700, shifts: 21, records: ['tiptoe', 'swing', 'valse'] } as Save
  save.cooks = ['fries', null]
  save.bistro = { ...grownBistro(), coins: 123, shifts: 4, gramophone: 'mix', playing: 'swing' }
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
    expect(reload(published)).toEqual({ ...published, bistro: null })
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
      upgrades: { oven: 99, table: -1, tray: '1', helipad: 3 }, gramophone: 'bossa', playing: 'bossa', cooks: ['burger'],
    }
    const save = reload({ ...both(), bistro: forged })!, empty = Object.fromEntries(Object.keys(newBistro().stock).map(i => [i, 0]))
    expect(save.bistro).toEqual({
      coins: 0, shifts: 0, stock: { ...empty, salmon: 2 }, recipes: ['salmon', 'vegetables', 'pear'],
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

describe('the purse of the bistro', () => {
  it('gets the takings only when the shift ends, and the burger bar gets nothing', () => {
    const save = both(), s = new BistroShift(save.bistro!, seeded(1))
    s.tick(0.05)
    s.coins = 60
    s.timeLeft = 0
    expect(save).toEqual(both())
    s.close()
    s.close()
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

it('a shared restaurant has no bistro, whatever its file or the other browser says', () => {
  const shared = found({ name: 'A', look: newSave().look })
  expect(shared.save.bistro).toBeNull()
  const forged = { ...shared, save: { ...shared.save, records: ['tiptoe', 'valse', 'tango'], gramophone: 'valse', bistro: grownBistro(), venue: 'bistro' } }
  expect(parseShared(JSON.stringify(forged))).toEqual(shared)
  expect(readCopy(forged)!.save.bistro).toBeNull()
})
