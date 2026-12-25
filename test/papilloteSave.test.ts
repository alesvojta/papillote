import { describe, expect, it } from 'vitest'
import { FINAL_HATS, RECORDS } from '../src/game/content'
import { buyRecord, chooseRecord, goTo, newLook, newSave, nextRecord, offersRecord, openBistro, openPapillote, openSushi, openVenues, parseSave, type Save } from '../src/game/save'
import { found, parseShared, readCopy } from '../src/net/shared'
import { factsOf, taste } from '../src/papillote/dishes'
import { cutOff } from '../src/papillote/room'
import {
  bookShift, canCook, edgeRange, grownPapillote, GUIDE_STEPS, menuDishes, missingToOpen, newPapillote, nextId, playerSkills, PRACTICE, practiceLevel, ROOM_SIZES, setupOf, staffOf, staffSkills, type PapilloteSave,
} from '../src/papillote/save'
import type { ItemKind, Placed, ShiftResult } from '../src/papillote/types'
import { grownSushi } from '../src/sushi/save'
import { version3, withPlayer, withVenues } from './games'

/** A game well under way in the first three venues. */
function three(): Save {
  const save = withPlayer(newSave(), { name: 'Jana' })
  Object.assign(save.venues.burgers, { coins: 700, shifts: 21 })
  Object.assign(openBistro(save), { coins: 123, shifts: 4 })
  Object.assign(openSushi(save)!, grownSushi(), { coins: 456, shifts: 2 })
  return save
}
/** All four venues, the last one fully built. */
function four(): Save {
  const save = three()
  Object.assign(openPapillote(save)!, grownPapillote(), { coins: 789, shifts: 12 })
  return save
}
const reload = (save: unknown) => parseSave(JSON.stringify(save))
/** Papillote with these fields replaced by whatever a file could hold, after reading. */
const read = (changes: object, from: PapilloteSave = grownPapillote()) => reload(withVenues(four(), { papillote: { ...four().venues.papillote, ...from, ...changes } }))!.venues.papillote!
const item = (kind: ItemKind, x: number, y: number, id = 1, level: 1 | 2 = 1): Placed => ({ id, kind, x, y, level })
/** What is left of these items in the smallest room, 10 × 7 with the kitchen edge at 4 and the door at 9, 3. */
const inRoom = (...items: unknown[]) => read({ room: { cols: 10, rows: 7, edge: 4, items } }).room.items
const result: ShiftResult = { earned: 200, spent: 60, served: 8, lost: 1, practice: { walk: 300, cook: 5, table: 9 } }

describe('a saved game with Papillote', () => {
  it('survives storing, export and import, new and grown', () => {
    expect(reload(four())).toEqual(four())
    expect(reload({ ...four(), venue: 'papillote' })).toEqual({ ...four(), venue: 'papillote' })
    const start = three()
    openPapillote(start)
    expect(reload(start)).toEqual(start)
  })
  it('reads a published game just as the player left it', () => {
    const { papillote: _, ...published } = version3(three())
    expect(reload(published)).toEqual(three())
    expect(reload({ ...published, venue: 'papillote' })!.venue).toBe('burgers')
  })
  it.each([['only the burger bar', 0], ['the bistro', 1], ['the sushi bar', 2]] as const)('reads a game with %s from before Papillote and hats without a loss', (_, venues) => {
    const save = three()
    if (venues < 2) save.venues.sushi = null
    if (venues < 1) save.venues.bistro = null
    save.player.records = save.player.records.filter(r => offersRecord(save, r))
    const { papillote: _p, hats: _h, ...old } = version3(save)
    if (!old.sushi) delete (old as Partial<typeof old>).sushi
    if (!old.bistro) delete (old as Partial<typeof old>).bistro
    expect(reload(old)).toEqual(save)
    expect(reload(reload(old))).toEqual(save)
  })
  it('reads an unfinished Papillote from before the critic, the finale, tips and hats without a loss', () => {
    const save = four(), own = save.venues.papillote!
    Object.assign(own, { reputation: { stars: 3, points: 250 }, menuSize: 4, menu: own.menu.slice(0, 4), guide: ['build', 'first', 'second', 'menu'] })
    save.venue = 'papillote'
    const { hats: _, ...old } = version3(structuredClone(save)), { invited: _i, finale: _f, ...unfinished } = old.papillote!
    expect(reload({ ...old, papillote: unfinished })).toEqual(save)
    // Before the guide there was no list of its steps. Whoever has played is not taught again.
    const { guide: _g, ...unguided } = unfinished
    expect(reload({ ...old, papillote: unguided })).toEqual(withVenues(save, { papillote: { ...own, guide: [...GUIDE_STEPS] } }))
  })
  it('opens from scratch, only once and only for somebody with a sushi bar', () => {
    const save = three()
    expect([openVenues(save).length, goTo(save, 'papillote')]).toEqual([3, false])
    expect(openPapillote(save)).toMatchObject(newPapillote())
    openPapillote(save)!.coins = 77
    expect(openPapillote(save)!.coins).toBe(77)
    expect(withVenues(save, { papillote: null })).toEqual(withPlayer(three(), { records: [...three().player.records, 'round'] }))
    expect([openVenues(save), goTo(save, 'papillote')]).toEqual([['burgers', 'bistro', 'sushi', 'papillote'], true])
    const early = withVenues(three(), { sushi: null })
    expect([openPapillote(early), early.venues.papillote]).toEqual([null, null])
    for (const missing of [{ sushi: null }, { bistro: null }]) expect(reload({ ...withVenues(four(), missing), venue: 'papillote' })).toMatchObject({ venues: { papillote: null }, venue: 'burgers' })
  })
  it('has its own purse and gramophone', () => {
    const save = four(), { burgers, bistro, sushi, papillote } = save.venues
    expect(buyRecord(save, 'bossa', papillote!)).toBe(true)
    expect([burgers.coins, bistro!.coins, sushi!.coins, papillote!.coins]).toEqual([700, 123, 456, 589])
    expect(chooseRecord(save.player.records, 'valse', papillote!)).toBe(true)
    expect(reload(save)).toEqual(save)
    expect(reload(withVenues(four(), { papillote: { ...four().venues.papillote, gramophone: 'tango', playing: 'moon' } }))!.venues.papillote).toMatchObject({ gramophone: 'round', playing: 'round' })
  })
  it('is not there for two players, whatever their file or the other browser says', () => {
    const shared = found({ name: 'A', look: newLook() }), { version: _, burgers: _b, ...rest } = shared, whole = four()
    Object.assign(whole.venues.papillote!, { reputation: { stars: 5, points: 0 }, invited: true, finale: true })
    whole.venues.burgers.cooks = ['burger', null]
    const forged = { ...rest, save: { ...version3(withPlayer(whole, { hats: [...FINAL_HATS], look: { ...whole.player.look, hat: 'parcel' } })), venue: 'papillote' } }
    const kept = { ...shared, burgers: { ...whole.venues.burgers, cooks: [] } }
    expect(parseShared(JSON.stringify(forged))).toEqual(kept)
    expect(parseShared(JSON.stringify({ ...kept, venues: whole.venues, player: whole.player, venue: 'papillote' }))).toEqual(kept)
    expect(readCopy(forged)).toEqual({ burgers: kept.burgers, tiers: [{}, {}], changes: 0 })
  })
})

describe('the records of Papillote', () => {
  const OWN = ['round', 'secret', 'lanterns'] as const
  it('stay out of sight and out of reach until it opens', () => {
    const save = three(), at = save.venues.burgers
    at.coins = 9999
    const before = structuredClone(save)
    for (const r of OWN) expect([offersRecord(save, r), buyRecord(save, r, at), chooseRecord(save.player.records, r, at)]).toEqual([false, false, false])
    expect(save).toEqual(before)
    const forged = withPlayer(three(), { records: [...three().player.records, ...OWN] })
    Object.assign(forged.venues.burgers, { gramophone: 'secret', playing: 'lanterns' })
    expect(reload(forged)).toEqual(three())
  })
  it('two are for sale and one comes with it for free', () => {
    const save = four(), own = save.venues.papillote!
    openPapillote(save)
    expect(save.player.records).toEqual([...three().player.records, 'round'])
    expect(nextRecord(save.player.records, own)).toBe('round')
    save.player.records = three().player.records
    own.coins = 9999
    expect([OWN.every(r => offersRecord(save, r)), buyRecord(save, 'round', own), own.coins]).toEqual([true, false, 9999])
    expect([buyRecord(save, 'secret', own), buyRecord(save, 'lanterns', own)]).toEqual([true, true])
    expect(own.coins).toBe(9999 - RECORDS.secret.price! - RECORDS.lanterns.price!)
  })
  it('play in every venue, as the others play in Papillote', () => {
    const save = four()
    save.player.records = [...save.player.records, 'secret', 'lanterns']
    for (const at of Object.values(save.venues).map(v => v!)) for (const r of save.player.records) {
      expect(chooseRecord(save.player.records, r, at)).toBe(true)
      expect(nextRecord(save.player.records, at)).toBe(r)
    }
    expect(reload(save)).toEqual(save)
  })
  it('reach a Papillote opened before it had music, and leave the other gramophones alone', () => {
    const save = four()
    chooseRecord(save.player.records, 'valse', save.venues.sushi!)
    const old = version3(save), silent = { ...old, records: three().player.records, papillote: { ...old.papillote, gramophone: 'tiptoe', playing: 'tiptoe' } }
    expect(reload(silent)).toEqual(save)
  })
})

describe('a damaged or forged Papillote', () => {
  it('leaves the other venues alone', () => {
    for (const papillote of [null, 'x', 7, true, []]) expect(reload(withVenues(three(), { papillote }))).toEqual(three())
    const save = reload(withVenues(three(), { papillote: { coins: -5, room: 'x', dishes: 7, menu: {}, parts: null, training: [], practice: 'x', reputation: 9 } }))!
    expect(save).toEqual(withVenues(withPlayer(three(), { records: [...three().player.records, 'round'] }), { papillote: { ...newPapillote(), gramophone: 'round', playing: 'round' } }))
  })
  it('keeps numbers within bounds', () => {
    const s = read({
      coins: 1e300, shifts: 'x', menuSize: 99, reputation: { stars: 12, points: -4 }, practice: { walk: 1.9, cook: null, table: 1e99, sleep: 5 },
      training: { rene: { walk: 9, hands: -1, cook: 2 }, vendy: 'x', sasha: { cook: '2', walk: 1 }, robot: { walk: 2 } },
    })
    expect(s).toMatchObject({ coins: 1e9, shifts: 0, menuSize: 6, reputation: { stars: 5, points: 0 }, practice: { walk: 1, cook: 0, table: 1e9 } })
    expect(s.practice).not.toHaveProperty('sleep')
    expect(s.training).toEqual({ rene: { walk: 2, hands: 0 }, vendy: { cook: 0, walk: 0 }, sasha: { cook: 0, walk: 1 } })
  })
  it('has nobody trained who is not here yet', () => {
    expect(read({ reputation: { stars: 2, points: 5 } }).training).toEqual({ ...grownPapillote().training, sasha: { cook: 0, walk: 0 } })
  })
  it('falls back to a room there can be', () => {
    for (const room of [null, 'x', { cols: 500, rows: 9 }, { cols: 16, rows: 7 }, { cols: NaN }]) expect(read({ room }).room).toEqual(newPapillote().room)
    for (const { cols, rows } of ROOM_SIZES) {
      const { min, max } = edgeRange(cols), edges = [-3, 1e9, 'x'].map(edge => read({ room: { cols, rows, edge, items: [] } }).room.edge)
      expect(edges).toEqual([min, max, 4])
    }
  })
  it('drops unknown items and those outside, in the doorway or on the wrong side', () => {
    const wrong = [
      item('robot' as ItemKind, 0, 0), item('constructor' as ItemKind, 0, 0), null, 7, item('stove', -1, 0), item('stove', 0, 7), item('stove', 0.5, 0), item('stove', '0' as any, 0), item('stove', NaN, 0),
      item('stove', 4, 0), item('oven', 6, 0), item('pass', 3, 0), item('pass', 5, 0), item('table2', 4, 0), item('table2', 0, 0), item('table2', 8, 0), item('table2', 7, 3), item('table6', 5, 5),
      item('flowers', 9, 3), item('picture', 2, 0), item('stove', 2, -1), item('picture', 10, -1),
    ]
    expect(inRoom(...wrong)).toEqual([])
    const right = [item('stove', 3, 0, 1, 2), item('pass', 4, 0, 2, 2), item('table2', 5, 0, 3), item('table6', 5, 4, 4), item('picture', 9, -1, 5)]
    expect(inRoom(...right)).toEqual(right)
  })
  it('keeps the first of two items in the same place, but lets carpets lie under things', () => {
    const table = item('table4', 5, 1, 1), carpet = item('carpet', 5, 0, 2)
    expect(inRoom(table, item('table2', 5, 2, 3), item('lamp', 7, 1, 4), carpet, item('carpet', 6, 2, 5))).toEqual([table, carpet])
  })
  it('gives items without a proper id a free one, and only stations and passes can be faster', () => {
    expect(inRoom(item('stove', 0, 0, 5), item('stove', 1, 0, 5), item('stove', 2, 0, 'x' as any), { kind: 'table2', x: 5, y: 0, id: -1, level: 2 }, { ...item('board', 3, 0, 9), level: 7, helipad: 1 }))
      .toEqual([item('stove', 0, 0, 5), item('stove', 1, 0, 1), item('stove', 2, 0, 2), item('table2', 5, 0, 3), item('board', 3, 0, 9)])
  })
  it('lets only what came with the house wait to be placed', () => {
    expect(read({ boxes: ['table2', 'stove', 'stove', 'table2', 'table2', 'table2', 'grill', 7] }).boxes).toEqual(['stove', 'table2', 'table2', 'table2'])
    expect(read({ boxes: [] }, newPapillote()).boxes).toEqual([])
    expect(read({ boxes: 'x' }, newPapillote()).boxes).toEqual(newPapillote().boxes)
    expect(read({ boxes: 'x' }).boxes).toEqual([])
    expect(read({ fresh: [3, 3, 999, 'x', 1] }).fresh).toEqual([1, 3])
  })
  it('has only dishes from known parts the player owns, and a menu of those', () => {
    const good = { id: 1, main: 'chicken', method: 'pan', side: 'potato', seasoning: 'lemon' }
    const dishes = [
      good, { ...good, id: 1, main: 'zucchini' }, { ...good, id: 2, main: 'dragon' }, { ...good, id: 3, main: 'beef' }, { ...good, id: 0 }, { ...good, id: 1.5 }, { ...good, id: '4' }, null, 'x',
      { ...good, id: 5, method: undefined }, { ...good, id: 6, name: '  \u0000Kuře\nmého   života ' + 'x'.repeat(99), price: 9999 }, { ...good, id: 7, name: '   ' }, { ...good, id: 8, name: 5 },
    ]
    const s = read({ dishes, menu: [7, 7, 2, 'x', 6, null, 1, 8], menuSize: 'x' }, newPapillote())
    expect(s.dishes.map(d => d.id)).toEqual([1, 6, 7, 8])
    expect(s.dishes[0]).toEqual(good)
    expect(s.dishes[1].name).toMatch(/^Kuře mého života x+$/)
    expect(s.dishes[1].name!.length).toBeLessThan(40)
    expect(s.dishes[1]).not.toHaveProperty('price')
    expect(s.dishes[2]).not.toHaveProperty('name')
    expect([s.menuSize, s.menu]).toEqual([3, [7, 6, 1]])
  })
  it('knows no parts, pairs or combinations that do not exist', () => {
    const s = read({ parts: { main: ['pear', 'dragon', 'pear'], side: 'x' }, tasted: ['pan+beef', 'beef+pan', 'beef+pan', 'beef+pear', 7], specials: ['risotto', 'soup', 'risotto', null] }, newPapillote())
    expect(s.parts).toEqual({ ...newPapillote().parts, main: ['chicken', 'zucchini', 'pear'] })
    expect([s.tasted, s.specials]).toEqual([['beef+pan'], ['risotto']])
  })
})

describe('Papillote during the break', () => {
  it('says what is missing before the first shift', () => {
    const s = newPapillote()
    expect(missingToOpen(s)).toEqual(['station', 'pass', 'table', 'menu'])
    s.room.items = [item('stove', 0, 0, 1), item('pass', 4, 2, 2), item('table2', 5, 0, 3)]
    expect(missingToOpen(s)).toEqual(['menu'])
    s.dishes = [{ id: 1, main: 'chicken', method: 'baked', side: 'potato', seasoning: 'lemon' }]
    s.menu = [1]
    expect([missingToOpen(s), canCook(s, s.dishes[0])]).toEqual([['station'], false])
    s.room.items.push(item('oven', 1, 0, nextId(s.room.items)))
    expect(missingToOpen(s)).toEqual([])
    expect([missingToOpen(grownPapillote()), cutOff(grownPapillote().room)]).toEqual([[], []])
  })
  it('remembers what was tasted', () => {
    const save = four(), s = save.venues.papillote!
    s.tasted = []
    s.specials = []
    expect(taste(s, s.dishes[0])).not.toBeNull()
    expect([s.tasted.length, s.coins]).toEqual([6, 789 - factsOf(s.dishes[0]).cost])
    expect(new Set(reload(save)!.venues.papillote!.tasted)).toEqual(new Set(s.tasted))
  })
})

describe('a shift in Papillote', () => {
  it('starts from the room, the menu and the people, and cannot change the save', () => {
    const s = grownPapillote(), setup = setupOf(s)
    expect(setup.room).toEqual(s.room)
    expect(setup.menu.map(d => d.id)).toEqual(s.menu)
    const { station, price, cost, seconds } = factsOf(s.dishes[0]), { id, ...parts } = s.dishes[0]
    expect(setup.menu[0]).toEqual({ id, parts, station, price, cost, seconds, special: null })
    expect(setup.staff.map(p => p.id)).toEqual(['rene', 'vendy', 'sasha'])
    setup.room.items.pop()
    setup.menu[0].parts.main = 'pear'
    expect(s).toEqual(grownPapillote())
  })
  it('keeps the order of the menu and leaves out dishes without their station', () => {
    const s = grownPapillote()
    s.menu = [4, 2, 1]
    s.room.items = s.room.items.filter(i => i.kind !== 'oven')
    expect(menuDishes(s).map(d => d.id)).toEqual([4, 2, 1])
    expect(setupOf(s).menu.map(d => d.id)).toEqual([4, 1])
  })
  it('has Saša only from the third star, and training and practice show', () => {
    const s = newPapillote()
    expect(staffOf(s)).toEqual(['rene', 'vendy'])
    expect([staffSkills(s, 'rene'), playerSkills(s)]).toEqual([{ walk: 1, cook: 1, table: 1, hands: 2 }, { walk: 1, cook: 1, table: 1, hands: 2 }])
    s.reputation.stars = 3
    expect(staffOf(s)).toEqual(['rene', 'vendy', 'sasha'])
    s.training.rene = { walk: 1, hands: 2 }
    expect(staffSkills(s, 'rene')).toEqual({ walk: 1.15, cook: 1, table: 1.4, hands: 4 })
    s.practice.walk = PRACTICE.goals.walk[0] - 1
    expect(practiceLevel(s, 'walk')).toBe(0)
    s.practice.walk++
    expect([practiceLevel(s, 'walk'), playerSkills(s).walk]).toEqual([1, 1.08])
    expect(practiceLevel(grownPapillote(), 'table')).toBe(3)
  })
  it('is booked into its own purse and nowhere else', () => {
    const save = four(), s = save.venues.papillote!
    s.fresh = [1]
    bookShift(s, result)
    const before = four().venues.papillote!, p = before.practice
    expect(save).toEqual(withVenues(four(), { papillote: { ...before, coins: 929, shifts: 13, coming: s.coming, practice: { walk: p.walk + 300, cook: p.cook + 5, table: p.table + 9 } } }))
    expect(reload(save)).toEqual(save)
    s.coins = 10
    bookShift(s, { ...result, earned: 0 })
    expect(s.coins).toBe(0)
  })
})
