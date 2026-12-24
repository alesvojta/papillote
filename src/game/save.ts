import {
  BISTRO_HOUSE, BISTRO_RECORD, COOKS, FIRST_RECORD, MENU_SIZE, PACE, portionOf, POWER, POWERUP_IDS, POWERUPS, RECIPE_IDS, RECIPES, RECORD_IDS, RECORDS, STOCK_IDS, STOCK_PRICE, SUSHI_HOUSE, TIER, UPGRADE_IDS, UPGRADES,
  type PowerupId, type RecipeId, type RecordId, type StockId, type Tier, type UpgradeId,
} from './content'
import { int } from './int'
import { DISH_IDS } from '../bistro/content'
import { newBistro, readBistro, type BistroSave } from '../bistro/save'
import { newSushi, readSushi, type SushiSave } from '../sushi/save'

export interface RecipeProgress {
  owned: boolean
  onMenu: boolean
  /** Tier chosen for the next shift. */
  tier: Tier
  /** Highest unlocked tier. */
  unlocked: Tier
  /** Dishes cooked at the highest unlocked tier. */
  progress: number
}
/** How the player character looks: an index into each list of options. */
export interface Look { skin: number; hair: number; cut: number; scarf: number; shirt: number }
/** What each venue's gramophone remembers. The records themselves belong to the player. */
export interface Gramophone {
  /** What it should play each shift: one record, or a different one every time. */
  gramophone: RecordId | 'mix'
  /** The record on it now, from the latest shift. */
  playing: RecordId
}
export const VENUES = ['burgers', 'bistro', 'sushi'] as const
export type Venue = (typeof VENUES)[number]
/** The bistro the player has opened, with a gramophone of its own. */
export type Bistro = BistroSave & Gramophone
/** The sushi bar the player has opened, with a gramophone of its own. */
export type Sushi = SushiSave & Gramophone
/**
 * One player's game. The name, look and records belong to the player; everything else at the
 * top level belongs to the burger bar, the first venue. A shared restaurant is a burger bar too.
 */
export interface Save extends Gramophone {
  version: 3
  name: string
  look: Look
  coins: number
  shifts: number
  stock: Record<StockId, number>
  recipes: Record<RecipeId, RecipeProgress>
  upgrades: Record<UpgradeId, number>
  powerups: Record<PowerupId, number>
  /** Kinds taken to the next shift; the position is the key that uses it. */
  loadout: PowerupId[]
  /** Records owned, playable in every venue. */
  records: RecordId[]
  /** Hired cooks, each with the recipe they cook, or null for a day off. Always empty in a shared restaurant. */
  cooks: (RecipeId | null)[]
  /** Null until the player opens it. Always null in a shared restaurant. */
  bistro: Bistro | null
  /** Null until the player opens it, which takes a bistro. Always null in a shared restaurant. */
  sushi: Sushi | null
  /** Where the player is, so the game goes on there next time. */
  venue: Venue
}

export function newSave(): Save {
  const stock = Object.fromEntries(STOCK_IDS.map(s => [s, 0])) as Save['stock']
  for (const r of ['burger', 'fries'] as const) for (const s of portionOf(r)) stock[s] += 5
  return {
    version: 3, name: '', look: { skin: 0, hair: 0, cut: 0, scarf: 0, shirt: 0 }, coins: 30, shifts: 0, stock,
    recipes: Object.fromEntries(RECIPE_IDS.map(r => {
      const owned = RECIPES[r].cost === 0
      return [r, { owned, onMenu: owned, tier: 1, unlocked: 1, progress: 0 }]
    })) as Save['recipes'],
    upgrades: { boots: 0, tray: 0, clock: 0, stools: 0, seat: 0 },
    // One of each to try out.
    powerups: { espresso: 1, pretzels: 1, broom: 0, bell: 0 },
    loadout: ['espresso', 'pretzels'],
    records: RECORD_IDS.filter(r => RECORDS[r].price === 0), gramophone: FIRST_RECORD, playing: FIRST_RECORD,
    cooks: [], bistro: null, sushi: null, venue: 'burgers',
  }
}

/** The player opens the bistro. It starts from scratch, with a record of its own, and an open one is never replaced. */
export function openBistro(s: Save): Bistro {
  if (!s.records.includes(BISTRO_RECORD)) s.records = [...s.records, BISTRO_RECORD]
  return s.bistro ??= { ...newBistro(), gramophone: BISTRO_RECORD, playing: BISTRO_RECORD }
}

/** The player opens the sushi bar, again from scratch. Only somebody with a bistro can. */
export function openSushi(s: Save): Sushi | null {
  if (!s.bistro) return null
  return s.sushi ??= { ...newSushi(), gramophone: FIRST_RECORD, playing: FIRST_RECORD }
}

/** A restaurant for two gets more customers, so it starts with twice the stock. */
export function newSharedSave(): Save {
  const s = newSave()
  for (const i of STOCK_IDS) s.stock[i] *= 2
  return s
}

// ---- Derived numbers

/** What belongs to a venue, its purse included, or null when it is not open. */
export const venueOf = (s: Save, venue: Venue): Save | Bistro | Sushi | null => (venue === 'burgers' ? s : s[venue])
export const openVenues = (s: Save) => VENUES.filter(v => venueOf(s, v))

export const menuOf = (s: Save) => RECIPE_IDS.filter(r => s.recipes[r].owned && s.recipes[r].onMenu)
export const menuFull = (s: Save) => menuOf(s).length >= MENU_SIZE
export const portions = (s: Save, r: RecipeId) => Math.min(...portionOf(r).map(i => s.stock[i]))
/** Whether this cook has something to do; a recipe taken off the menu means a day off. */
export const isWorking = (s: Save, cook: number) => { const r = s.cooks[cook]; return !!r && s.recipes[r].onMenu }
/** What the next cook costs, or null when there is nobody left to hire. */
export const cookPrice = (s: Save): number | null => COOKS.prices[s.cooks.length] ?? null
/** Stars earned across all known recipes. */
export const starCount = (s: Save) => RECIPE_IDS.reduce((n, r) => n + (s.recipes[r].owned ? s.recipes[r].unlocked : 0), 0)
export const portionCost = (r: RecipeId) => portionOf(r).reduce((sum, i) => sum + STOCK_PRICE[i], 0)
export const emergencyPrice = (i: StockId) => STOCK_PRICE[i] * PACE.emergencyMarkup
/** The fine for orders and dishes not served by closing time: what their ingredients cost, but never more than there is in the purse. */
export const wasteFine = (coins: number, costs: number[]) => Math.min(coins, costs.reduce((sum, c) => sum + c, 0))
/** The house for sale appears once the player knows half of the recipes. Later the street stays open. */
export const seesStreet = (s: Save) => !!s.bistro || RECIPE_IDS.filter(r => s.recipes[r].owned).length >= BISTRO_HOUSE.recipes
export const canBuyBistro = (s: Save) => !s.bistro && seesStreet(s) && s.coins >= BISTRO_HOUSE.price
/** The street has a third house, for sale or already the player's sushi bar. */
export const seesSushiHouse = (s: Save) => !!s.sushi || (!!s.bistro && DISH_IDS.every(d => s.bistro!.recipes.includes(d)))
/** What each purse pays for the third house: the burger bar as much as it can, the bistro the rest. Null when they cannot, or when there is nothing to buy. */
export function sushiHouseBill(s: Save): { burgers: number; bistro: number } | null {
  if (s.sushi || !s.bistro || !seesSushiHouse(s)) return null
  const burgers = Math.min(s.coins, SUSHI_HOUSE.price), bistro = SUSHI_HOUSE.price - burgers
  return s.bistro.coins < bistro ? null : { burgers, bistro }
}
/** Whether the gramophone shows this record at all. */
export const offersRecord = (s: Save, r: RecordId) => !!venueOf(s, RECORDS[r].venue ?? 'burgers')
export const upgradePrice = (s: Save, u: UpgradeId): number | null => UPGRADES[u][s.upgrades[u]] ?? null

// ---- Break actions. Each returns whether it happened.

function pay(s: { coins: number }, price: number): boolean {
  if (s.coins < price) return false
  s.coins -= price
  return true
}
export function buyStock(s: Save, item: StockId, count: number): boolean {
  if (!pay(s, STOCK_PRICE[item] * count)) return false
  s.stock[item] += count
  return true
}
export function buyPortions(s: Save, r: RecipeId, count: number): boolean {
  if (!pay(s, portionCost(r) * count)) return false
  for (const i of portionOf(r)) s.stock[i] += count
  return true
}
export function buyRecipe(s: Save, r: RecipeId): boolean {
  const p = s.recipes[r]
  if (p.owned || !pay(s, RECIPES[r].cost)) return false
  p.onMenu = !menuFull(s)
  p.owned = true
  return true
}
export function buyUpgrade(s: Save, u: UpgradeId): boolean {
  const price = upgradePrice(s, u)
  if (price === null || !pay(s, price)) return false
  s.upgrades[u]++
  return true
}
export function buyPowerup(s: Save, p: PowerupId): boolean {
  if (s.powerups[p] >= POWER.pieces || !pay(s, POWERUPS[p].price)) return false
  s.powerups[p]++
  if (!s.loadout.includes(p) && s.loadout.length < POWER.kinds) s.loadout.push(p)
  return true
}
/** The new cook starts with a dish from the menu that no other cook has. */
export function hireCook(s: Save): boolean {
  const price = cookPrice(s)
  if (price === null || !pay(s, price)) return false
  s.cooks.push(menuOf(s).find(r => !s.cooks.includes(r)) ?? null)
  return true
}
/** Without a recipe the cook has a day off. Two cooks never share one. */
export function assignCook(s: Save, cook: number, r: RecipeId | null): boolean {
  if (!(cook in s.cooks) || (r && (!s.recipes[r].onMenu || s.cooks.some((x, i) => x === r && i !== cook)))) return false
  s.cooks[cook] = r
  return true
}
/** Takes a kind to the next shift or leaves it home. A new one replaces the oldest choice. */
export function toggleLoadout(s: Save, p: PowerupId): boolean {
  if (s.loadout.includes(p)) s.loadout = s.loadout.filter(x => x !== p)
  else s.loadout = [...s.loadout, p].slice(-POWER.kinds)
  return true
}
/** Paid from the purse of the venue `at`. Plays there right away, unless the records take turns. */
export function buyRecord(s: Save, r: RecordId, at: Save | Bistro | Sushi = s): boolean {
  const { price } = RECORDS[r]
  if (price === null || !offersRecord(s, r) || s.records.includes(r) || !pay(at, price)) return false
  s.records = RECORD_IDS.filter(x => x === r || s.records.includes(x))
  if (at.gramophone !== 'mix') chooseRecord(s, r, at)
  return true
}
export function chooseRecord(s: Save, choice: RecordId | 'mix', at: Gramophone = s): boolean {
  if (choice === 'mix' ? s.records.length < 2 : !s.records.includes(choice)) return false
  at.gramophone = choice
  if (choice !== 'mix') at.playing = choice
  return true
}
/** Puts on the record for the next shift. Taking turns never repeats the previous one. */
export function nextRecord(s: Save, random = Math.random, at: Gramophone = s): RecordId {
  const others = s.records.filter(r => r !== at.playing)
  if (at.gramophone !== 'mix') at.playing = at.gramophone
  else if (others.length) at.playing = others[Math.floor(random() * others.length)]
  return at.playing
}
export function toggleMenu(s: Save, r: RecipeId): boolean {
  const p = s.recipes[r]
  if (!p.owned || (p.onMenu ? menuOf(s).length === 1 : menuFull(s))) return false
  p.onMenu = !p.onMenu
  return true
}
export function chooseTier(s: Save, r: RecipeId, tier: Tier): boolean {
  const p = s.recipes[r]
  if (!p.owned || tier > p.unlocked) return false
  p.tier = tier
  return true
}

/** Pays for the house from the burger bar's purse and takes the player there. */
export function buyBistro(s: Save): boolean {
  if (!canBuyBistro(s) || !pay(s, BISTRO_HOUSE.price)) return false
  openBistro(s)
  return goTo(s, 'bistro')
}
/** Pays for the third house from both purses at once and takes the player there. The only purchase that reaches into more than one. */
export function buySushiBar(s: Save): boolean {
  const bill = sushiHouseBill(s)
  if (!bill || !pay(s, bill.burgers) || !pay(s.bistro!, bill.bistro)) return false
  openSushi(s)
  return goTo(s, 'sushi')
}
export function goTo(s: Save, venue: Venue): boolean {
  if (venue === s.venue || !venueOf(s, venue)) return false
  s.venue = venue
  return true
}

/** Counts a cooked dish toward the next star. Returns true when a tier unlocks. */
export function addMastery(s: Save, r: RecipeId, tier: Tier): boolean {
  const p = s.recipes[r]
  if (tier !== p.unlocked || p.unlocked === 4) return false
  if (++p.progress < TIER[tier].toNext) return false
  p.unlocked = (p.unlocked + 1) as Tier
  p.progress = 0
  return true
}

/** The game never ends in bankruptcy: tops coins up to a handful of burgers. Returns the gift. */
export function rescue(s: Save): number {
  const need = portionCost('burger') * 5
  const cookable = RECIPE_IDS.filter(r => s.recipes[r].owned).reduce((n, r) => n + portions(s, r), 0)
  if (cookable >= 5 || s.coins >= need) return 0
  const gift = need - s.coins
  s.coins = need
  return gift
}

/** Version 2 briefly used Czech crowns, about 14 to a coin. */
const CROWNS_PER_COIN = 14

function readGramophone(s: Save, raw: any, at: Gramophone) {
  chooseRecord(s, raw.gramophone, at)
  if (s.records.includes(raw.playing)) at.playing = raw.playing
}

/** Reads a save field by field, since it may come from an older version or an imported file. */
export function parseSave(json: string | null): Save | null {
  if (!json) return null
  try {
    const raw = JSON.parse(json)
    if (![1, 2, 3].includes(raw?.version) || typeof raw.coins !== 'number') return null
    const s = newSave()
    s.name = typeof raw.name === 'string' ? raw.name.slice(0, 14) : ''
    s.coins = int(raw.version === 2 ? Math.round(raw.coins / CROWNS_PER_COIN) : raw.coins, 0)
    s.shifts = int(raw.shifts, 0)
    for (const k of Object.keys(s.look) as (keyof Look)[]) s.look[k] = int(raw.look?.[k], 0, 20)
    for (const i of STOCK_IDS) s.stock[i] = int(raw.stock?.[i], 0)
    for (const u of UPGRADE_IDS) s.upgrades[u] = int(raw.upgrades?.[u], 0, UPGRADES[u].length)
    for (const p of POWERUP_IDS) s.powerups[p] = int(raw.powerups?.[p], s.powerups[p], POWER.pieces)
    if (Array.isArray(raw.loadout)) s.loadout = POWERUP_IDS.filter(p => raw.loadout.includes(p)).sort((a, b) => raw.loadout.indexOf(a) - raw.loadout.indexOf(b)).slice(0, POWER.kinds)
    const records: unknown[] = Array.isArray(raw.records) ? raw.records : []
    const bistro = readBistro(raw.bistro), sushi = readSushi(raw.sushi)
    if (bistro) Object.assign(openBistro(s), bistro)
    if (bistro && sushi) Object.assign(openSushi(s)!, sushi)
    // Only now is it known which venues are open, and so which records there can be.
    s.records = RECORD_IDS.filter(r => s.records.includes(r) || (records.includes(r) && offersRecord(s, r)))
    // A bistro opened before it had music remembers a record nobody chose.
    if (s.bistro && records.includes(BISTRO_RECORD)) readGramophone(s, raw.bistro, s.bistro)
    if (s.sushi) readGramophone(s, raw.sushi, s.sushi)
    readGramophone(s, raw, s)
    if (openVenues(s).includes(raw.venue)) s.venue = raw.venue
    for (const r of RECIPE_IDS) {
      const p = s.recipes[r], q = raw.recipes?.[r]
      if (!q) continue
      p.owned = p.owned || q.owned === true
      p.onMenu = false
      p.onMenu = p.owned && q.onMenu === true && !menuFull(s)
      p.unlocked = int(q.unlocked, 1, 4, 1) as Tier
      p.tier = int(q.tier, 1, p.unlocked, 1) as Tier
      p.progress = int(q.progress, 0)
    }
    if (Array.isArray(raw.cooks)) {
      for (const r of raw.cooks.slice(0, COOKS.prices.length)) s.cooks.push(RECIPE_IDS.includes(r) && s.recipes[r as RecipeId].owned && !s.cooks.includes(r) ? r : null)
    }
    if (menuOf(s).length === 0) s.recipes.burger.onMenu = true
    return s
  } catch {
    return null
  }
}
