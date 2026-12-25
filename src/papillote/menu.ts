/** What the player does with dishes during the break: buys parts and places on the menu, saves dishes and offers them. No drawing. */
import { PART_PRICE, PLACE_PRICE } from './content'
import { cleanName, PARTS, partsKey, type PartId } from './dishes'
import { canCook, DISH_LIMIT, MENU_PLACES, nextId, type PapilloteSave } from './save'
import type { Dish, Parts } from './types'

const pay = (s: PapilloteSave, price: number) => s.coins >= price && ((s.coins -= price), true)

// ---- Parts and places

/** The parts of a dish that would have to be bought first. Ways of cooking are never among them. */
export const missingParts = (s: PapilloteSave, p: Parts): PartId[] =>
  (['main', 'side', 'seasoning'] as const).filter(k => !(s.parts[k] as PartId[]).includes(p[k])).map(k => p[k])
export const partsPrice = (ids: readonly PartId[]) => ids.reduce((sum, id) => sum + (PART_PRICE[id as keyof typeof PART_PRICE] ?? 0), 0)
/** Buys everything the dish still needs, all or nothing. */
export function buyParts(s: PapilloteSave, p: Parts): boolean {
  const ids = missingParts(s, p)
  if (!ids.length || !pay(s, partsPrice(ids))) return false
  const own = <T extends PartId>(all: readonly T[], had: T[]) => all.filter(x => had.includes(x) || ids.includes(x))
  s.parts = { main: own(PARTS.main, s.parts.main), side: own(PARTS.side, s.parts.side), seasoning: own(PARTS.seasoning, s.parts.seasoning) }
  return true
}
/** Null when there are no more places to buy. */
export const placePrice = (s: PapilloteSave): number | null => (s.menuSize < MENU_PLACES.max ? PLACE_PRICE[s.menuSize - MENU_PLACES.start] : null)
export function buyPlace(s: PapilloteSave): boolean {
  const price = placePrice(s)
  if (price === null || !pay(s, price)) return false
  s.menuSize++
  return true
}

// ---- Dishes

/** The saved dish made of the same parts; there can be only one. */
export const savedDish = (s: PapilloteSave, p: Parts) => s.dishes.find(d => partsKey(d) === partsKey(p))
/** Null when the player already has it, does not own its parts, or has no space for more. A free place on the menu is used right away. */
export function saveDish(s: PapilloteSave, { main, method, side, seasoning, name }: Parts & { name?: string }): Dish | null {
  const parts = { main, method, side, seasoning }, typed = cleanName(name)
  if (savedDish(s, parts) || missingParts(s, parts).length || s.dishes.length >= DISH_LIMIT) return null
  const dish: Dish = { id: nextId(s.dishes), ...parts, ...(typed && { name: typed }) }
  s.dishes.push(dish)
  offer(s, dish)
  return dish
}
/** An empty name brings the original one back. */
export function renameDish(d: Dish, typed: string) {
  const name = cleanName(typed)
  if (name) d.name = name
  else delete d.name
}
export function deleteDish(s: PapilloteSave, { id }: Dish) {
  s.dishes = s.dishes.filter(d => d.id !== id)
  s.menu = s.menu.filter(x => x !== id)
}

// ---- The menu

/** Why a dish cannot go on the menu now: its station is not in the room, or every place is taken. */
export type Obstacle = 'station' | 'full'
export const obstacleTo = (s: PapilloteSave, d: Dish): Obstacle | null => (!canCook(s, d) ? 'station' : s.menu.length >= s.menuSize ? 'full' : null)
export function offer(s: PapilloteSave, d: Dish): boolean {
  if (s.menu.includes(d.id) || obstacleTo(s, d)) return false
  s.menu.push(d.id)
  return true
}
export function withdraw(s: PapilloteSave, { id }: Dish) { s.menu = s.menu.filter(x => x !== id) }
