import { describe, expect, it } from 'vitest'
import { FINAL_HATS, HAT_IDS, HATS } from '../src/game/content'
import { buyHat, canBuyHat, giveFinalHats, newBurgers, newLook, newSave, parseSave, showsHat, wearHat, type PlayerSave } from '../src/game/save'
import { DuoBreak } from '../src/net/duoBreak'
import { found, parseShared, readCopy, readPerson } from '../src/net/shared'
import { version3 } from './games'

/** The player and the purse of the burger bar. */
const rich = (coins = 9999) => ({ p: newSave().player, at: { ...newBurgers(), coins } })
const reload = (p: PlayerSave) => parseSave(JSON.stringify({ ...newSave(), player: p }))!.player

describe('hats', () => {
  it('are paid once, put on right away, and can be swapped for free', () => {
    const { p: s, at } = rich(HATS.cap + HATS.baseball)
    expect(wearHat(s, 'cap')).toBe(false)
    expect(buyHat(s, 'cap', at)).toBe(true)
    expect(s.look.hat).toBe('cap')
    expect(buyHat(s, 'cap', at)).toBe(false)
    expect(buyHat(s, 'baseball', at)).toBe(true)
    expect(at.coins).toBe(0)
    expect(buyHat(s, 'toque', at)).toBe(false)
    expect(s.hats).toEqual(['cap', 'baseball'])
    expect(wearHat(s, null)).toBe(true)
    expect(s.look.hat).toBeUndefined()
    expect(wearHat(s, 'cap')).toBe(true)
    expect(at.coins).toBe(0)
  })
  it('take the coins only from the venue where they are bought', () => {
    const { p: s, at } = rich(10), bistro = { coins: HATS.toque }
    expect(buyHat(s, 'toque', bistro)).toBe(true)
    expect([at.coins, bistro.coins]).toEqual([10, 0])
  })
  it('are saved, and a file cannot bring one that was not bought', () => {
    const { p: s, at } = rich()
    for (const h of HAT_IDS) buyHat(s, h, at)
    expect(reload(s)).toEqual(s)
    const read = (x: object) => reload({ ...newSave().player, ...x })
    expect(read({ look: { ...s.look, hat: 'toque' } }).look.hat).toBeUndefined()
    expect(read({ hats: ['crown', 'cap', 'cap'], look: { hat: 'crown' } as any })).toMatchObject({ hats: ['cap'], look: newLook() })
    const { hats: _, ...old } = version3(newSave())
    expect(parseSave(JSON.stringify(old))).toEqual(newSave())
  })
  it('stay out of a shared restaurant', () => {
    const { p, at } = rich()
    buyHat(p, 'toque', at)
    giveFinalHats(p)
    expect(readPerson({ name: 'A', look: p.look }).look.hat).toBeUndefined()
    const shared = found({ name: 'A', look: p.look })
    expect(shared.people[0].look.hat).toBeUndefined()
    expect(readCopy({ ...shared, version: undefined, save: version3({ ...newSave(), player: p }) })!.burgers).toEqual(newBurgers())
  })
})

describe('hats earned in the finale', () => {
  it('cannot be bought or worn before', () => {
    const { p: s, at } = rich()
    expect(FINAL_HATS).toEqual(['parcel', 'stars', 'cover'])
    for (const h of FINAL_HATS) expect([buyHat(s, h, at), wearHat(s, h)]).toEqual([false, false])
    expect([at.coins, s.hats]).toEqual([9999, []])
  })
  it('come all at once, and only the first time one goes on', () => {
    const { p: s, at } = rich()
    buyHat(s, 'beret', at)
    giveFinalHats(s)
    expect(s.hats).toEqual(['beret', ...FINAL_HATS])
    expect(s.look.hat).toBe('parcel')
    wearHat(s, 'stars')
    giveFinalHats(s)
    expect(s.hats).toEqual(['beret', ...FINAL_HATS])
    expect(s.look.hat).toBe('stars')
    expect(at.coins).toBe(9999 - HATS.beret)
  })
  it('stay in a saved game, also the one being worn', () => {
    const { p: s } = rich()
    giveFinalHats(s)
    for (const h of FINAL_HATS) {
      wearHat(s, h)
      expect(reload(s)).toEqual(s)
    }
  })
  it('are a secret in the wardrobe until then, and never news', () => {
    const { p: s, at } = rich(), shown = () => HAT_IDS.filter(h => showsHat(s, h)), offers = () => HAT_IDS.filter(h => canBuyHat(s, h, at))
    const sold = HAT_IDS.filter(h => !FINAL_HATS.includes(h))
    expect([shown(), offers()]).toEqual([sold, sold])
    giveFinalHats(s)
    expect([shown(), offers()]).toEqual([HAT_IDS, sold])
  })
})

it('either of two players can put on any record, and the other one hears it too', () => {
  const host = found({ name: 'A', look: newLook() }), guest = parseShared(JSON.stringify({ ...host, seat: 1 }))!
  const wire = (send: (m: any) => void) => ({ together: true, online: true, replaced: false, send: (m: object) => send(JSON.parse(JSON.stringify(m))) })
  const none = () => {}
  const a: DuoBreak = new DuoBreak(host, wire(m => b.accept(m)), none, none, none)
  const b: DuoBreak = new DuoBreak(guest, wire(m => a.receiveAct(m.n, m.a)), none, none, none)
  for (const [who, record] of [[a, 'train'], [b, 'tango']] as const) {
    expect(who.act({ do: 'play', record })).toBe(true)
    expect([host.burgers.playing, guest.burgers.playing, host.burgers.coins]).toEqual([record, record, newBurgers().coins])
  }
})
