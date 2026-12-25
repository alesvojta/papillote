import { expect, it } from 'vitest'
import { cs } from '../src/i18n/cs'
import { en } from '../src/i18n/en'
import { pickLanguage } from '../src/i18n/language'
import { newLook } from '../src/game/save'
import { found, parseShared } from '../src/net/shared'

it('the player’s choice beats the browser, and unknown languages get English', () => {
  expect(pickLanguage(null, 'cs-CZ')).toBe('cs')
  expect(pickLanguage(null, 'cs')).toBe('cs')
  expect(pickLanguage(null, 'de-DE')).toBe('en')
  expect(pickLanguage(null, undefined)).toBe('en')
  expect(pickLanguage('en', 'cs-CZ')).toBe('en')
  expect(pickLanguage('cs', 'en-US')).toBe('cs')
  expect(pickLanguage('nonsense', 'cs-CZ')).toBe('cs')
})

/** Every text with the path to it; functions are filled in with samples. */
const texts = (x: unknown, path = ''): [string, string][] =>
  typeof x === 'string' ? [[path, x]]
    : typeof x === 'function' ? [[path, x(3, 7)]]
      : Object.entries(x as object).flatMap(([k, v]) => texts(v, `${path}.${k}`))

it('both languages have the same texts and none is empty', () => {
  // The compiler checks the keys but not the lengths of lists.
  expect(texts(cs).map(([p]) => p)).toEqual(texts(en).map(([p]) => p))
  for (const [path, text] of [...texts(cs), ...texts(en)]) expect(text, path).not.toBe('')
  for (const [path, text] of texts(en)) expect(text, path).not.toMatch(/[ěščřžýáíůúťďň]/i)
})

it('a player without a name is stored without one, so each device shows its own word', () => {
  const game = found({ name: ' ', look: newLook() })
  expect(game.people.map(p => p.name)).toEqual(['', ''])
  const old = JSON.stringify({ ...game, version: undefined, save: { version: 3, ...game.burgers }, people: [{ ...game.people[0], name: 'Hráč 1' }, { ...game.people[1], name: 'Jana' }] })
  expect(parseShared(old)!.people.map(p => p.name)).toEqual(['', 'Jana'])
})
