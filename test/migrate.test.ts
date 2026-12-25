/** Games in `saves/` were written by the real code of older versions; the names say which one. Every value in them has to arrive. */
import { expect, it } from 'vitest'
import { newBurgers, newSave, openBistro, openPapillote, openSushi, parseSave } from '../src/game/save'
import { parseShared } from '../src/net/shared'
import { newBistro } from '../src/bistro/save'
import { newPapillote } from '../src/papillote/save'
import { newSushi } from '../src/sushi/save'
import { version3 } from './games'

const FILES = import.meta.glob<string>('./saves/*.json', { eager: true, query: '?raw', import: 'default' })
const old = (name: string) => JSON.parse(FILES[`./saves/${name}.json`])
const read = (raw: unknown) => parseSave(JSON.stringify(raw))!

it.each(['3.2.2', '3.2.2-papillote'])('reads a game from %s with everything in it', name => {
  const raw = old(name), game = read(raw)
  expect(version3(game)).toEqual({ papillote: null, ...raw })
  expect(Object.keys(game)).toEqual(['version', 'player', 'venue', 'venues'])
  expect(read(game)).toEqual(game)
})
it('reads the first games with Papillote, from before the critic and the finale', () => {
  const raw = old('3.2.2-papillote-first')
  expect(raw.papillote).not.toHaveProperty('finale')
  expect(version3(read(raw))).toEqual({ ...raw, papillote: { ...raw.papillote, invited: false, finale: false } })
})
it('reads a game from 2.2.4, which had neither the sushi bar nor hats nor stars in the bistro', () => {
  const { powerups: _, loadout: _l, ...raw } = old('2.2.4'), { stars } = newBistro()
  expect(version3(read(raw))).toEqual({ ...raw, hats: [], sushi: null, papillote: null, bistro: { ...raw.bistro, stars } })
})
it('reads a game from 1.0.0 and leaves out power-ups, which are gone', () => {
  const { powerups: _, loadout: _l, ...raw } = old('1.0.0')
  expect(version3(read(raw))).toEqual({ ...raw, hats: [], cooks: [], bistro: null, sushi: null, papillote: null, venue: 'burgers' })
  expect(read(old('1.0.0'))).toEqual(read(raw))
})
it.each([['version-1', 412], ['version-2', 700]])('reads a game of %s with one nameless player and coins', (name, coins) => {
  const { version, recipes, ...raw } = old(name), { burgers } = read(old(name)).venues, all = newBurgers()
  expect(read(old(name))).toEqual({ ...newSave(), venues: { ...newSave().venues, burgers } })
  // Stock and recipes added later start empty.
  const stock = { ...Object.fromEntries(Object.keys(all.stock).map(i => [i, 0])), ...raw.stock }
  expect(burgers).toEqual({ ...all, ...raw, coins, stock, recipes: { ...all.recipes, ...recipes } })
})
it.each(['shared-first', 'shared-1.0.0', 'shared-3.2.2'])('reads a restaurant of two from %s', name => {
  const raw = old(name), game = parseShared(JSON.stringify(raw))!, { save, ...rest } = raw
  const { coins, shifts, stock, recipes, upgrades, gramophone, playing } = save
  // Before the English version the default name was stored in Czech.
  const people = name === 'shared-first' ? [{ ...raw.people[0], name: '' }, raw.people[1]] : raw.people
  expect(game).toEqual({ ...rest, version: 4, people, burgers: { coins, shifts, stock, recipes, upgrades, gramophone, playing, cooks: [] } })
  expect(parseShared(JSON.stringify(game))).toEqual(game)
})
it('keeps a new game in every venue the same through version 3', () => {
  const s = newSave()
  for (const open of [openBistro, openSushi, openPapillote]) { open(s); expect(read(version3(s))).toEqual(s) }
  expect(s.venues).toMatchObject({ bistro: newBistro(), sushi: newSushi(), papillote: newPapillote() })
})
it('a game for one is not a restaurant of two, nor the other way round', () => {
  expect([parseShared(JSON.stringify(old('3.2.2'))), read(old('shared-3.2.2')), read(parseShared(JSON.stringify(old('shared-3.2.2'))))]).toEqual([null, null, null])
  for (const raw of [null, 7, 'x', [], {}, { version: 4 }, { version: 0, coins: 5 }, { version: 3 }, { version: '3', coins: 5 }]) expect([read(raw), parseShared(JSON.stringify(raw))]).toEqual([null, null])
})
