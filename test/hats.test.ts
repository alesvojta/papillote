import { describe, expect, it } from 'vitest'
import { FINAL_HATS, HAT_IDS, HATS } from '../src/game/content'
import { buyHat, canBuyHat, giveFinalHats, newSave, openBistro, parseSave, showsHat, wearHat } from '../src/game/save'
import { DuoBreak } from '../src/net/duoBreak'
import { found, parseShared, readCopy, readPerson } from '../src/net/shared'

const rich = (coins = 9999) => Object.assign(newSave(), { coins })

describe('hats', () => {
  it('are paid once, put on right away, and can be swapped for free', () => {
    const s = rich(HATS.cap + HATS.baseball)
    expect(wearHat(s, 'cap')).toBe(false)
    expect(buyHat(s, 'cap')).toBe(true)
    expect(s.look.hat).toBe('cap')
    expect(buyHat(s, 'cap')).toBe(false)
    expect(buyHat(s, 'baseball')).toBe(true)
    expect(s.coins).toBe(0)
    expect(buyHat(s, 'toque')).toBe(false)
    expect(s.hats).toEqual(['cap', 'baseball'])
    expect(wearHat(s, null)).toBe(true)
    expect(s.look.hat).toBeUndefined()
    expect(wearHat(s, 'cap')).toBe(true)
    expect(s.coins).toBe(0)
  })
  it('take the coins only from the venue where they are bought', () => {
    const s = rich(10), bistro = openBistro(s)
    bistro.coins = HATS.toque
    expect(buyHat(s, 'toque', bistro)).toBe(true)
    expect([s.coins, bistro.coins]).toEqual([10, 0])
  })
  it('are saved, and a file cannot bring one that was not bought', () => {
    const s = rich()
    for (const h of HAT_IDS) buyHat(s, h)
    expect(parseSave(JSON.stringify(s))).toEqual(s)
    const read = (x: object) => parseSave(JSON.stringify({ ...newSave(), ...x }))!
    expect(read({ look: { ...s.look, hat: 'toque' } }).look.hat).toBeUndefined()
    expect(read({ hats: ['crown', 'cap', 'cap'], look: { hat: 'crown' } })).toMatchObject({ hats: ['cap'], look: newSave().look })
    const { hats: _, ...old } = newSave()
    expect(parseSave(JSON.stringify(old))).toEqual(newSave())
  })
  it('stay out of a shared restaurant', () => {
    const s = rich()
    buyHat(s, 'toque')
    giveFinalHats(s)
    expect(readPerson({ name: 'A', look: s.look }).look.hat).toBeUndefined()
    const copy = readCopy({ ...found({ name: 'A', look: s.look }), save: s })!
    expect(copy.save.hats).toEqual([])
    expect(copy.save.look.hat).toBeUndefined()
  })
})

describe('hats earned in the finale', () => {
  it('cannot be bought or worn before', () => {
    const s = rich()
    expect(FINAL_HATS).toEqual(['parcel', 'stars', 'cover'])
    for (const h of FINAL_HATS) expect([buyHat(s, h), wearHat(s, h)]).toEqual([false, false])
    expect([s.coins, s.hats]).toEqual([9999, []])
  })
  it('come all at once, and only the first time one goes on', () => {
    const s = rich()
    buyHat(s, 'beret')
    giveFinalHats(s)
    expect(s.hats).toEqual(['beret', ...FINAL_HATS])
    expect(s.look.hat).toBe('parcel')
    wearHat(s, 'stars')
    giveFinalHats(s)
    expect(s.hats).toEqual(['beret', ...FINAL_HATS])
    expect(s.look.hat).toBe('stars')
    expect(s.coins).toBe(9999 - HATS.beret)
  })
  it('stay in a saved game, also the one being worn', () => {
    const s = rich()
    giveFinalHats(s)
    for (const h of FINAL_HATS) {
      wearHat(s, h)
      expect(parseSave(JSON.stringify(s))).toEqual(s)
    }
  })
  it('are a secret in the wardrobe until then, and never news', () => {
    const s = rich(), shown = () => HAT_IDS.filter(h => showsHat(s, h)), offers = () => HAT_IDS.filter(h => canBuyHat(s, h))
    const sold = HAT_IDS.filter(h => !FINAL_HATS.includes(h))
    expect([shown(), offers()]).toEqual([sold, sold])
    giveFinalHats(s)
    expect([shown(), offers()]).toEqual([HAT_IDS, sold])
  })
})

it('either of two players can put on any record, and the other one hears it too', () => {
  const host = found({ name: 'A', look: newSave().look }), guest = parseShared(JSON.stringify({ ...host, seat: 1 }))!
  const wire = (send: (m: any) => void) => ({ together: true, online: true, replaced: false, send: (m: object) => send(JSON.parse(JSON.stringify(m))) })
  const none = () => {}
  const a: DuoBreak = new DuoBreak(host, wire(m => b.accept(m)), none, none, none)
  const b: DuoBreak = new DuoBreak(guest, wire(m => a.receiveAct(m.n, m.a)), none, none, none)
  for (const [who, record] of [[a, 'train'], [b, 'tango']] as const) {
    expect(who.act({ do: 'play', record })).toBe(true)
    expect([host.save.playing, guest.save.playing, host.save.coins]).toEqual([record, record, newSave().coins])
  }
})
