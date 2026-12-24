import { describe, expect, it } from 'vitest'
import { HAT_IDS, HATS } from '../src/game/content'
import { buyHat, newSave, openBistro, parseSave, wearHat } from '../src/game/save'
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
    expect(readPerson({ name: 'A', look: s.look }).look.hat).toBeUndefined()
    const copy = readCopy({ ...found({ name: 'A', look: s.look }), save: s })!
    expect(copy.save.hats).toEqual([])
    expect(copy.save.look.hat).toBeUndefined()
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
