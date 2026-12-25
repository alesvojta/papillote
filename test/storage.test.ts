import { beforeEach, describe, expect, it, vi } from 'vitest'
import { newSave } from '../src/game/save'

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
    const save = JSON.stringify({ ...newSave(), name: 'Alex', coins: 1234 })
    const s = storage({ 'undercooked.save.2': save, 'undercooked.shared.1': 'x', 'undercooked.language': 'cs', 'undercooked.muted': '1', 'undercooked.volume.music': '0.4', other: 'stays' })
    const { solo } = await open(s)
    expect(solo.load(2)).toMatchObject({ name: 'Alex', coins: 1234 })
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
