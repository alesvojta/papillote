/** The whole way of a simulated person: the burger bar, the bistro and the sushi bar, with the real rules and purses. */
import { COOKS, type Tier } from '../src/game/content'
import { buyBistro, buySushiBar, goTo, newSave, seesSushiHouse } from '../src/game/save'
import { KINDS, SUSHI_STOCK_IDS, SUSHI_STOCK_PRICE } from '../src/sushi/content'
import type { SushiSave } from '../src/sushi/save'
import { SushiShift } from '../src/sushi/shift'
import * as bistro from './bistroPlayer'
import * as burgers from './burgerPlayer'
import { seeded } from './seeded'
import * as sushi from './sushiPlayer'

/** The same two people in all three venues. `delay` = seconds between clicks in the first two, `most` = the highest tier they manage in the other two. */
export const PEOPLE = {
  beginner: { delay: 1.4, most: 2 as Tier, habits: sushi.PLAYERS.beginner },
  skilled: { delay: 0.8, most: 4 as Tier, habits: sushi.PLAYERS.skilled },
}
export type Person = keyof typeof PEOPLE
/**
 * Where the coins for the third house come from. `bistro`: the player stays there. `burgers`: finishes the bistro, then goes back
 * to the burger bar. `turns`: finishes the bistro, then takes turns. `hurry`: leaves the bistro as soon as the house is for sale.
 */
export type Route = 'bistro' | 'burgers' | 'turns' | 'hurry'

export interface SushiDay { earned: number; waste: number; emergency: number; /** Coins the shift brought or took, less the ingredients it used up. */ profit: number; coins: number; bought: sushi.Goal[] }

/** Coins together with what the ingredients in stock cost. */
export const worth = (s: SushiSave) => SUSHI_STOCK_IDS.reduce((sum, i) => sum + s.stock[i] * SUSHI_STOCK_PRICE[i], s.coins)

/**
 * Plays in the sushi bar until everything is learned and bought, for this many shifts, or `until` something. After each one the person buys
 * the first thing in `order` as long as the coins reach it, and keeps `reserve` for ingredients.
 */
export function growSushi(s: SushiSave, who: Person, { order = sushi.goals, reserve = 200, shifts = Infinity, seed = 0, until = () => !order(s).length } = {}) {
  const days: SushiDay[] = []
  let gifts = 0
  while (days.length < shifts && !until()) {
    if (sushi.restock(s)) gifts++
    for (const k of KINDS) s.stars[k].tier = Math.min(PEOPLE[who].most, s.stars[k].unlocked) as Tier
    const before = worth(s), rng = seed * 10007 + days.length * 97 + 1
    const { earned, waste, emergency } = sushi.play(new SushiShift(s, seeded(rng)), PEOPLE[who].habits, seeded(rng + 50))
    const profit = worth(s) - before, bought: sushi.Goal[] = []
    for (let next = order(s)[0]; next && s.coins - sushi.priceOf(s, next)! >= reserve && sushi.buy(s, next); next = order(s)[0]) bought.push(next)
    days.push({ earned, waste, emergency, profit, coins: s.coins, bought })
  }
  return { days, gifts }
}

/** Plays until everything in the sushi bar is learned and bought. Times are shifts since the very first one; `bistroGrown` stays 0 when the player left before. */
export function journey(who: Person, route: Route, seed = 0) {
  const { delay, most } = PEOPLE[who], save = newSave(), { venues } = save, home = venues.burgers, at = { bistro: 0, bistroGrown: 0, sushi: 0, sushiGrown: 0 }
  let n = 0
  const shift = () => ++n * 97 + seed * 10007
  const inBurgers = () => {
    burgers.restock(home, 1)
    burgers.playShift(home, delay, shift(), 1)
    burgers.spend(home)
  }
  const inBistro = () => {
    bistro.restock(venues.bistro!)
    bistro.playIn(venues.bistro!, delay, shift())
    bistro.spend(venues.bistro!, most)
    if (!at.bistroGrown && bistro.isGrown(venues.bistro!)) at.bistroGrown = n
  }
  // The bistro comes after the cooks, who earn the coins for it.
  while (home.cooks.length < COOKS.prices.length || !buyBistro(save)) inBurgers()
  at.bistro = n
  // The street shows the third house once every dish is known; most people finish the bistro first.
  const ready = () => route === 'hurry' ? seesSushiHouse(save) : at.bistroGrown > 0
  while (!ready() || !buySushiBar(save)) {
    const back = ready() && (route !== 'turns' || save.venue === 'bistro') && route !== 'bistro'
    goTo(save, back ? 'burgers' : 'bistro')
    if (back) inBurgers()
    else inBistro()
  }
  at.sushi = n
  const { days, gifts } = growSushi(venues.sushi!, who, { seed })
  at.sushiGrown = n + days.length
  return { at, days, gifts, save }
}
