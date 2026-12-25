/**
 * Two devices of which one still runs the published version 3.2.2, taken from the tag in git, as a page left open or cached would.
 * Skipped where the tag is missing, such as in the shallow copy that publishes the game.
 */
// @ts-expect-error The project has no types of Node.
import { execFileSync } from 'node:child_process'
// @ts-expect-error The same.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
// @ts-expect-error The same.
import { tmpdir } from 'node:os'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { newLook } from '../src/game/save'
import * as pairing from '../src/net/pairing'
import * as session from '../src/net/session'
import * as shared from '../src/net/shared'

const TAG = 'v3.2.2'
const show = (path: string): string => execFileSync('git', ['show', `${TAG}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
const published = (() => { try { return !!show('package.json') } catch { return false } })()

/** What a page consists of here. Both versions have it under the same names. */
type Page = typeof pairing & typeof session & typeof shared
const NOW: Page = { ...pairing, ...session, ...shared }
let OLD: Page, folder = ''
beforeAll(async () => {
  if (!published) return
  folder = mkdtempSync(`${tmpdir()}/papillote-`)
  const copy = (path: string) => {
    mkdirSync(`${folder}/${path}`, { recursive: true })
    for (const name of show(path).split('\n').slice(2).filter(Boolean)) {
      if (name.endsWith('/')) copy(`${path}/${name.slice(0, -1)}`)
      else if (name.endsWith('.ts')) writeFileSync(`${folder}/${path}/${name}`, show(`${path}/${name}`))
    }
  }
  copy('src')
  const load = (name: string) => import(/* @vite-ignore */ `${folder}/src/net/${name}.ts`)
  OLD = { ...await load('pairing'), ...await load('session'), ...await load('shared') }
}, 60_000)
afterAll(() => { if (folder) rmSync(folder, { recursive: true }) })

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))
/** The burger bar of a restaurant in either shape. */
const bar = (game: any) => game.burgers ?? game.save
const facts = (game: any) => {
  const { coins, shifts, stock, recipes, upgrades, gramophone, playing } = bar(game)
  return clone({ coins, shifts, stock, recipes, upgrades, gramophone, playing, tiers: game.tiers, changes: game.changes, people: game.people, id: game.id, room: game.room })
}

/** Founds a restaurant on the first page and invites the second one. */
function pairUp(pages: Page[], game: any = pages[0].found({ name: 'Petr', look: newLook() }), kept: any = null) {
  const sides: any[] = []
  const inviter: any = new pages[0].Inviter(game, m => joiner.receive(clone(m)), s => { sides[0] = clone(s) })
  const joiner: any = new pages[1].Joiner({ name: 'Jana', look: newLook() }, { find: () => kept, hasSpace: () => true }, m => inviter.receive(clone(m)), s => { sides[1] = clone(s) }, () => {})
  inviter.receive({ t: 'peer', on: true })
  return sides
}
/** Opens the restaurant on both pages, each from what its device has stored, and connects them. */
function meet(pages: Page[], stored: any[]) {
  const air: { to: number; m: any }[] = [], sent: any[] = [], screens = ['break', 'break']
  const sessions = pages.map((page, i) => {
    const game = page.parseShared(JSON.stringify(stored[i]))!
    const wire = { together: true, online: true, replaced: false, send: (m: object) => { air.push({ to: 1 - i, m: clone(m) }); sent.push(m) } }
    return new page.Session(game, wire, { store: () => { stored[i] = clone(game) }, refresh: () => {}, toBreak: () => { screens[i] = 'break' }, toShift: () => { screens[i] = 'shift' } })
  })
  const deliver = () => { for (let x; (x = air.shift());) sessions[x.to].receive(x.m) }
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 20; i++) {
      for (const s of sessions) { s.shift?.tick(0.05); s.shift?.drain(); s.tick() }
      deliver()
    }
  }
  for (const s of sessions) s.receive({ t: 'peer', on: true })
  deliver()
  return { sessions, deliver, run, screens, sent }
}

describe.skipIf(!published).each([['founder', 0], ['invited player', 1]])('when the %s still has version 3.2.2', (_, late) => {
  const pages = () => (late ? [NOW, OLD] : [OLD, NOW])
  it('they can found a restaurant, shop and play a shift together, and both keep the same result', () => {
    const stored = pairUp(pages())
    expect(facts(stored[0])).toEqual(facts(stored[1]))
    bar(stored[0]).coins = bar(stored[1]).coins = 500
    const t = meet(pages(), stored)
    for (const [who, action] of [[0, { do: 'upgrade', upgrade: 'boots' }], [1, { do: 'upgrade', upgrade: 'clock' }], [0, { do: 'play', record: 'festival' }], [1, { do: 'tier', recipe: 'burger', tier: 1 }], [1, { do: 'stock', stock: 'bun', count: 5 }]] as const) {
      expect(t.sessions[who].rest.act(action)).toBe(true)
      t.deliver()
    }
    expect(facts(stored[0])).toEqual(facts(stored[1]))
    expect(facts(stored[late])).toMatchObject({ upgrades: { boots: 1, clock: 1 }, playing: 'festival', changes: 5 })
    for (const s of t.sessions) s.rest.setReady(true)
    t.deliver()
    t.run(4)
    expect(t.screens).toEqual(['shift', 'shift'])
    const [host, guest] = t.sessions.map(s => s.shift as any)
    guest.cook('burger')
    t.run(1)
    expect(host.players[1].table.recipe).toBe('burger')
    host.save.coins += 50
    host.timeLeft = 0
    t.run(1)
    expect([guest.over, t.sessions[0].shift]).toEqual([true, null])
    expect(facts(stored[0])).toEqual(facts(stored[1]))
    expect(facts(stored[late]).shifts).toBe(1)
    // Whatever each page stored is read by itself after a reload, and later by the new version.
    stored.forEach((s, i) => expect(facts(pages()[i].parseShared(JSON.stringify(s)))).toEqual(facts(s)))
    for (const s of stored) expect(facts(NOW.parseShared(JSON.stringify(s)))).toEqual(facts(s))
  })
  it.each([0, 1])('the copy that is ahead wins, also when it is the one of player %i', ahead => {
    const stored = pairUp(pages())
    Object.assign(bar(stored[ahead]), { shifts: 4, coins: 777 })
    meet(pages(), stored)
    expect(stored.map(s => [bar(s).shifts, bar(s).coins])).toEqual([[4, 777], [4, 777]])
  })
  it('a new invitation keeps the newer copy of the invited device', () => {
    const stored = pairUp(pages()), kept = pages()[1].parseShared(JSON.stringify(stored[1]))!
    Object.assign(bar(kept), { shifts: 3, coins: 333 })
    const again = pairUp(pages(), pages()[0].parseShared(JSON.stringify(stored[0])), kept)
    expect([bar(again[1]).coins, again[1].room === again[0].room]).toEqual([333, true])
  })
})

it('sends only the restaurant, in the shape every published version reads', () => {
  const stored = pairUp([NOW, NOW]), { sent } = meet([NOW, NOW], stored), copies = sent.filter(m => m.copy).map(m => m.copy)
  expect(copies.length).toBeGreaterThan(2)
  for (const copy of copies) {
    expect(Object.keys(copy)).toEqual(['save', 'tiers', 'changes'])
    expect(Object.keys(copy.save).sort()).toEqual(['coins', 'cooks', 'gramophone', 'playing', 'recipes', 'shifts', 'stock', 'upgrades', 'version'])
    expect(copy.save.version).toBe(3)
  }
})
