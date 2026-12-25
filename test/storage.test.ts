import { beforeEach, describe, expect, it, vi } from 'vitest'
import { newSave, parseSave } from '../src/game/save'
import { parseShared } from '../src/net/shared'
import { withPlayer } from './games'
import old from './saves/3.2.2.json?raw'
import oldShared from './saves/shared-3.2.2.json?raw'

/** A browser's storage, which can be full. */
function storage(content: Record<string, string>, room = Infinity) {
  const data = new Map(Object.entries(content))
  const size = () => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0)
  return {
    data, getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => { data.delete(k) },
    setItem(k: string, v: string) {
      const before = data.get(k)
      data.set(k, v)
      if (size() <= room) return
      if (before === undefined) data.delete(k); else data.set(k, before)
      throw new Error('full')
    },
  }
}
const open = async (s: ReturnType<typeof storage>) => { vi.resetModules(); vi.stubGlobal('localStorage', s); return import('../src/slots') }
beforeEach(() => () => { vi.unstubAllGlobals() })

describe('keys from the working title', () => {
  it('moves games and settings to the new keys and removes the old ones', async () => {
    const save = JSON.stringify(withPlayer(newSave(), { name: 'Alex' }))
    const s = storage({ 'undercooked.save.2': save, 'undercooked.shared.1': 'x', 'undercooked.language': 'cs', 'undercooked.muted': '1', 'undercooked.volume.music': '0.4', other: 'stays' })
    const { solo } = await open(s)
    expect(solo.load(2)).toEqual(JSON.parse(save))
    expect(Object.fromEntries(s.data)).toEqual({ 'papillote.save.2': save, 'papillote.shared.1': 'x', 'papillote.language': 'cs', 'papillote.muted': '1', 'papillote.volume.music': '0.4', other: 'stays' })
  })
  it('never overwrites a game already stored under the new key', async () => {
    const s = storage({ 'undercooked.save.1': 'old', 'papillote.save.1': 'new' })
    await open(s)
    expect(s.data.get('papillote.save.1')).toBe('new')
    expect(s.data.get('undercooked.save.1')).toBe('old')
  })
  it('finishes a move that was interrupted', async () => {
    const s = storage({ 'undercooked.save.1': 'same', 'papillote.save.1': 'same' })
    await open(s)
    expect([...s.data.keys()]).toEqual(['papillote.save.1'])
  })
  it('works without room for two copies', async () => {
    const s = storage({ 'undercooked.save.1': 'a'.repeat(100) }, 130)
    await open(s)
    expect([...s.data.keys()]).toEqual(['papillote.save.1'])
  })
  it('does nothing in a new browser', async () => {
    const s = storage({})
    await open(s)
    expect(s.data.size).toBe(0)
  })
})

describe('games stored by older versions', () => {
  const now = JSON.stringify(parseSave(old)), nowShared = JSON.stringify(parseShared(oldShared))
  it('are rewritten in all six slots, whatever their keys were called', async () => {
    const s = storage(Object.fromEntries([1, 2, 3].flatMap(n => [[`${n < 3 ? 'undercooked' : 'papillote'}.save.${n}`, old], [`${n < 3 ? 'papillote' : 'undercooked'}.shared.${n}`, oldShared]])))
    const { solo, shared } = await open(s)
    expect(Object.fromEntries(s.data)).toEqual(Object.fromEntries([1, 2, 3].flatMap(n => [[`papillote.save.${n}`, now], [`papillote.shared.${n}`, nowShared]])))
    expect(JSON.parse(now)).toMatchObject({ version: 4, player: { name: 'Alex', hats: ['cap', 'toque'] }, venues: { burgers: { coins: 1234 }, bistro: { coins: 567 }, sushi: { coins: 890 } } })
    expect([solo.free(), shared.free()]).toEqual([undefined, undefined])
  })
  it('are written only once', async () => {
    const s = storage({ 'papillote.save.1': old, 'papillote.shared.2': oldShared })
    await open(s)
    const after = new Map(s.data), write = vi.spyOn(s, 'setItem')
    await open(s)
    expect(write).not.toHaveBeenCalled()
    expect(s.data).toEqual(after)
  })
  it('stay in the old form when the storage is full, and can still be played', async () => {
    const s = storage({ 'papillote.save.1': old, 'papillote.shared.1': oldShared }, old.length + oldShared.length + 40)
    s.setItem = () => { throw new Error('full') }
    const { solo, shared } = await open(s)
    expect([s.data.get('papillote.save.1'), s.data.get('papillote.shared.1')]).toEqual([old, oldShared])
    expect([JSON.stringify(solo.load(1)), JSON.stringify(shared.load(1))]).toEqual([now, nowShared])
  })
  it('do not hold each other up: an interrupted start is finished by the next one', async () => {
    const s = storage({ 'undercooked.save.1': old, 'undercooked.save.2': old, 'undercooked.shared.3': oldShared }), { setItem } = s
    // The page is closed before every write in turn.
    for (let writes = 0; writes < 8; writes++) {
      let left = writes
      s.setItem = (k, v) => { if (!left--) throw new Error('closed'); left = Math.max(left, 0); setItem(k, v) }
      await open(s)
      for (const [key, text] of [['save.1', now], ['save.2', now], ['shared.3', nowShared]]) {
        const found = s.data.get(`papillote.${key}`) ?? s.data.get(`undercooked.${key}`)!
        expect(JSON.stringify(key.startsWith('save') ? parseSave(found) : parseShared(found))).toBe(text)
      }
    }
    s.setItem = setItem
    await open(s)
    expect(Object.fromEntries(s.data)).toEqual({ 'papillote.save.1': now, 'papillote.save.2': now, 'papillote.shared.3': nowShared })
  })
  it('stay untouched when they cannot be read', async () => {
    const damaged = { 'papillote.save.1': old.slice(0, 500), 'papillote.save.2': '{"version":3}', 'papillote.save.3': 'null', 'papillote.shared.1': oldShared.replace('"seat":1,"people"', '"people"') }
    const s = storage(damaged)
    await open(s)
    expect(Object.fromEntries(s.data)).toEqual(damaged)
  })
})

describe('a game from a newer version', () => {
  const solo5 = JSON.stringify({ ...newSave(), version: 5 }), shared5 = JSON.stringify({ ...parseShared(oldShared), version: 5 })
  it('is not read, not written over, and its slot is not free', async () => {
    const s = storage({ 'papillote.save.1': solo5, 'papillote.shared.1': shared5 }), { solo, shared } = await open(s)
    expect([solo.load(1), shared.load(1), solo.isNewer(1), shared.isNewer(1), solo.free(), shared.free()]).toEqual([null, null, true, true, 2, 2])
    solo.store(1, newSave())
    shared.store(1, parseShared(oldShared)!)
    expect(Object.fromEntries(s.data)).toEqual({ 'papillote.save.1': solo5, 'papillote.shared.1': shared5 })
  })
  it('cannot be loaded from a file either', () => {
    for (const text of [solo5, shared5, JSON.stringify({ ...JSON.parse(old), version: 5 })]) expect([parseSave(text), parseShared(text)]).toEqual([null, null])
  })
})
