import {
  BISTRO_HOUSE, BISTRO_RECORD, COOKS, FINAL_HATS, FIRST_RECORD, HAT_IDS, HATS, MENU_SIZE, PACE, PAPILLOTE_HOUSE, PAPILLOTE_RECORD, portionOf, RECIPE_IDS, RECIPES, RECORD_IDS, RECORDS, STOCK_IDS, STOCK_PRICE, SUSHI_HOUSE, SUSHI_RECORD, UPGRADE_IDS, UPGRADES,
  type HatId, type RecipeId, type RecordId, type StockId, type Tier, type UpgradeId,
} from './content'
import { int } from './int'
import { choose, newMastery, practise, readMastery, type Mastery } from './mastery'
import { upgradeSave, VERSION } from './migrate'
import { DISH_IDS } from '../bistro/content'
import { newBistro, readBistro, type BistroSave } from '../bistro/save'
import { newPapillote, readPapillote, type PapilloteSave } from '../papillote/save'
import { KINDS } from '../sushi/content'
import { newSushi, readSushi, type SushiSave } from '../sushi/save'

export interface RecipeProgress extends Mastery {
  owned: boolean
  onMenu: boolean
}
/** How the player character looks: an index into each list of options, and one of their hats, if they wear any. */
export interface Look { skin: number; hair: number; cut: number; scarf: number; shirt: number; hat?: HatId }
/** The parts of the look that are free to change. */
export type LookPart = Exclude<keyof Look, 'hat'>
/** What each venue's gramophone remembers. The records themselves belong to the player. */
export interface Gramophone {
  /** What it should play each shift: one record, or a different one every time. */
  gramophone: RecordId | 'mix'
  /** The record on it now, from the latest shift. */
  playing: RecordId
}
export const VENUES = ['burgers', 'bistro', 'sushi', 'papillote'] as const
export type Venue = (typeof VENUES)[number]
/** The bistro the player has opened, with a gramophone of its own. */
export type Bistro = BistroSave & Gramophone
/** The sushi bar the player has opened, with a gramophone of its own. */
export type Sushi = SushiSave & Gramophone
/** The venue Papillote the player has opened, with a gramophone of its own. */
export type Papillote = PapilloteSave & Gramophone
/** The burger bar, the first venue. A shared restaurant is one too. */
export interface Burgers extends Gramophone {
  coins: number
  shifts: number
  stock: Record<StockId, number>
  recipes: Record<RecipeId, RecipeProgress>
  upgrades: Record<UpgradeId, number>
  /** Hired cooks, each with the recipe they cook, or null for a day off. Always empty in a shared restaurant. */
  cooks: (RecipeId | null)[]
}
/** What belongs to the player and goes with them to every venue. */
export interface PlayerSave {
  name: string
  look: Look
  /** Hats bought or earned. */
  hats: HatId[]
  /** Records owned. */
  records: RecordId[]
}
/** Every venue has a purse of its own. Those that are null are not open yet; they open in this order. */
export interface Venues {
  burgers: Burgers
  bistro: Bistro | null
  sushi: Sushi | null
  papillote: Papillote | null
}
/** One player's game. Older shapes are in `migrate.ts`. */
export interface Save {
  version: typeof VERSION
  player: PlayerSave
  /** Where the player is, so the game goes on there next time. */
  venue: Venue
  venues: Venues
}

export const newLook = (): Look => ({ skin: 0, hair: 0, cut: 0, scarf: 0, shirt: 0 })
export function newBurgers(): Burgers {
  const stock = Object.fromEntries(STOCK_IDS.map(s => [s, 0])) as Burgers['stock']
  for (const r of ['burger', 'fries'] as const) for (const s of portionOf(r)) stock[s] += 5
  return {
    coins: 30, shifts: 0, stock,
    recipes: Object.fromEntries(RECIPE_IDS.map(r => {
      const owned = RECIPES[r].cost === 0
      return [r, { owned, onMenu: owned, ...newMastery() }]
    })) as Burgers['recipes'],
    upgrades: { boots: 0, tray: 0, clock: 0, stools: 0, seat: 0 }, cooks: [], gramophone: FIRST_RECORD, playing: FIRST_RECORD,
  }
}
export const newSave = (): Save => ({
  version: VERSION,
  player: { name: '', look: newLook(), hats: [], records: RECORD_IDS.filter(r => RECORDS[r].price === 0) },
  venue: 'burgers', venues: { burgers: newBurgers(), bistro: null, sushi: null, papillote: null },
})

const giveRecord = ({ player }: Save, r: RecordId) => { if (!player.records.includes(r)) player.records = [...player.records, r] }
/** The player opens the bistro. It starts from scratch, with a record of its own, and an open one is never replaced. */
export function openBistro(s: Save): Bistro {
  giveRecord(s, BISTRO_RECORD)
  return s.venues.bistro ??= { ...newBistro(), gramophone: BISTRO_RECORD, playing: BISTRO_RECORD }
}

/** The player opens the sushi bar, again from scratch and with a record. Only somebody with a bistro can. */
export function openSushi(s: Save): Sushi | null {
  if (!s.venues.bistro) return null
  giveRecord(s, SUSHI_RECORD)
  return s.venues.sushi ??= { ...newSushi(), gramophone: SUSHI_RECORD, playing: SUSHI_RECORD }
}

/** The player opens Papillote, again from scratch and with a record. Only somebody with a sushi bar can. */
export function openPapillote(s: Save): Papillote | null {
  if (!s.venues.sushi) return null
  giveRecord(s, PAPILLOTE_RECORD)
  return s.venues.papillote ??= { ...newPapillote(), gramophone: PAPILLOTE_RECORD, playing: PAPILLOTE_RECORD }
}

/** A restaurant for two gets more customers, so it starts with twice the stock. */
export function newSharedBurgers(): Burgers {
  const b = newBurgers()
  for (const i of STOCK_IDS) b.stock[i] *= 2
  return b
}

// ---- Derived numbers

/** What belongs to a venue, its purse included. */
export type VenueSave = NonNullable<Venues[Venue]>
export const openVenues = (s: Save) => VENUES.filter(v => s.venues[v])
/** The venue where the player is. */
export const currentVenue = (s: Save): VenueSave => s.venues[s.venue]!

export const menuOf = (b: Burgers) => RECIPE_IDS.filter(r => b.recipes[r].owned && b.recipes[r].onMenu)
export const menuFull = (b: Burgers) => menuOf(b).length >= MENU_SIZE
export const portions = (b: Burgers, r: RecipeId) => Math.min(...portionOf(r).map(i => b.stock[i]))
/** Whether this cook has something to do; a recipe taken off the menu means a day off. */
export const isWorking = (b: Burgers, cook: number) => { const r = b.cooks[cook]; return !!r && b.recipes[r].onMenu }
/** What the next cook costs, or null when there is nobody left to hire. */
export const cookPrice = (b: Burgers): number | null => COOKS.prices[b.cooks.length] ?? null
/** Stars earned across all known recipes. */
export const starCount = (b: Burgers) => RECIPE_IDS.reduce((n, r) => n + (b.recipes[r].owned ? b.recipes[r].unlocked : 0), 0)
export const portionCost = (r: RecipeId) => portionOf(r).reduce((sum, i) => sum + STOCK_PRICE[i], 0)
export const emergencyPrice = (i: StockId) => STOCK_PRICE[i] * PACE.emergencyMarkup
/** The fine for orders and dishes not served by closing time: what their ingredients cost, but never more than there is in the purse. */
export const wasteFine = (coins: number, costs: number[]) => Math.min(coins, costs.reduce((sum, c) => sum + c, 0))
/** The house for sale appears once the player knows half of the recipes. Later the street stays open. */
export const seesStreet = ({ venues: { burgers, bistro } }: Save) => !!bistro || RECIPE_IDS.filter(r => burgers.recipes[r].owned).length >= BISTRO_HOUSE.recipes
export const canBuyBistro = (s: Save) => !s.venues.bistro && seesStreet(s) && s.venues.burgers.coins >= BISTRO_HOUSE.price
/** The street has a third house, for sale or already the player's sushi bar. */
export const seesSushiHouse = ({ venues: { bistro, sushi } }: Save) => !!sushi || (!!bistro && DISH_IDS.every(d => bistro.recipes.includes(d)))
/** The street has a fourth house, for sale or already the player's Papillote. */
export const seesPapilloteHouse = ({ venues: { sushi, papillote } }: Save) => !!papillote || (!!sushi && KINDS.every(k => sushi.kinds.includes(k)))
/** What each purse pays for a house. */
export type Bill = Partial<Record<Venue, number>>
/** Every open venue pays as much as it can, in the order they opened. Null when they cannot reach the price. */
function split(s: Save, price: number): Bill | null {
  const bill: Bill = {}
  for (const v of openVenues(s)) price -= bill[v] = Math.min(s.venues[v]!.coins, price)
  return price ? null : bill
}
/** What each purse pays for the third house. Null when they cannot, or when there is nothing to buy. */
export const sushiHouseBill = (s: Save) => (s.venues.sushi || !seesSushiHouse(s) ? null : split(s, SUSHI_HOUSE.price))
/** The same for the fourth house. */
export const papilloteHouseBill = (s: Save) => (s.venues.papillote || !seesPapilloteHouse(s) ? null : split(s, PAPILLOTE_HOUSE.price))
/** Whether the gramophone shows this record at all. */
export const offersRecord = (s: Save, r: RecordId) => !!s.venues[RECORDS[r].venue ?? 'burgers']
/** Whether the wardrobe shows this hat at all. Those that are not for sale stay a secret until they are earned. */
export const showsHat = (p: PlayerSave, h: HatId) => HATS[h] !== null || p.hats.includes(h)
export const canBuyHat = (p: PlayerSave, h: HatId, at: { coins: number }) => {
  const price = HATS[h]
  return price !== null && !p.hats.includes(h) && at.coins >= price
}
export const upgradePrice = (b: Burgers, u: UpgradeId): number | null => UPGRADES[u][b.upgrades[u]] ?? null

// ---- Break actions. Each returns whether it happened.

function pay(s: { coins: number }, price: number): boolean {
  if (s.coins < price) return false
  s.coins -= price
  return true
}
export function buyStock(b: Burgers, item: StockId, count: number): boolean {
  if (!pay(b, STOCK_PRICE[item] * count)) return false
  b.stock[item] += count
  return true
}
export function buyPortions(b: Burgers, r: RecipeId, count: number): boolean {
  if (!pay(b, portionCost(r) * count)) return false
  for (const i of portionOf(r)) b.stock[i] += count
  return true
}
export function buyRecipe(b: Burgers, r: RecipeId): boolean {
  const p = b.recipes[r]
  if (p.owned || !pay(b, RECIPES[r].cost)) return false
  p.onMenu = !menuFull(b)
  p.owned = true
  return true
}
export function buyUpgrade(b: Burgers, u: UpgradeId): boolean {
  const price = upgradePrice(b, u)
  if (price === null || !pay(b, price)) return false
  b.upgrades[u]++
  return true
}
/** The new cook starts with a dish from the menu that no other cook has. */
export function hireCook(b: Burgers): boolean {
  const price = cookPrice(b)
  if (price === null || !pay(b, price)) return false
  b.cooks.push(menuOf(b).find(r => !b.cooks.includes(r)) ?? null)
  return true
}
/** Without a recipe the cook has a day off. Two cooks never share one. */
export function assignCook(b: Burgers, cook: number, r: RecipeId | null): boolean {
  if (!(cook in b.cooks) || (r && (!b.recipes[r].onMenu || b.cooks.some((x, i) => x === r && i !== cook)))) return false
  b.cooks[cook] = r
  return true
}
/** Paid from the purse of the venue `at`. Plays there right away, unless the records take turns. */
export function buyRecord(s: Save, r: RecordId, at: VenueSave): boolean {
  const { price } = RECORDS[r], { player } = s
  if (price === null || !offersRecord(s, r) || player.records.includes(r) || !pay(at, price)) return false
  player.records = RECORD_IDS.filter(x => x === r || player.records.includes(x))
  if (at.gramophone !== 'mix') chooseRecord(player.records, r, at)
  return true
}
/** Paid from the purse of the venue `at` and put on right away. */
export function buyHat(p: PlayerSave, hat: HatId, at: { coins: number }): boolean {
  if (!canBuyHat(p, hat, at) || !pay(at, HATS[hat]!)) return false
  p.hats = [...p.hats, hat]
  return wearHat(p, hat)
}
/** The hats earned in the finale. The parcel goes on right away, but only the first time. */
export function giveFinalHats(p: PlayerSave): void {
  const first = !p.hats.includes('parcel')
  p.hats = [...p.hats, ...FINAL_HATS.filter(h => !p.hats.includes(h))]
  if (first) wearHat(p, 'parcel')
}
/** Without a hat the player wears the dotted scarf. */
export function wearHat(p: PlayerSave, hat: HatId | null): boolean {
  if (hat && !p.hats.includes(hat)) return false
  if (hat) p.look.hat = hat
  else delete p.look.hat
  return true
}
/** `owned` are the records there are to choose from: the player's own, or all of them in a shared restaurant. */
export function chooseRecord(owned: readonly RecordId[], choice: RecordId | 'mix', at: Gramophone): boolean {
  if (choice === 'mix' ? owned.length < 2 : !owned.includes(choice)) return false
  at.gramophone = choice
  if (choice !== 'mix') at.playing = choice
  return true
}
/** Puts on the record for the next shift. Taking turns never repeats the previous one. */
export function nextRecord(owned: readonly RecordId[], at: Gramophone, random = Math.random): RecordId {
  const others = owned.filter(r => r !== at.playing)
  if (at.gramophone !== 'mix') at.playing = at.gramophone
  else if (others.length) at.playing = others[Math.floor(random() * others.length)]
  return at.playing
}
export function toggleMenu(b: Burgers, r: RecipeId): boolean {
  const p = b.recipes[r]
  if (!p.owned || (p.onMenu ? menuOf(b).length === 1 : menuFull(b))) return false
  p.onMenu = !p.onMenu
  return true
}
export function chooseTier(b: Burgers, r: RecipeId, tier: Tier): boolean {
  const p = b.recipes[r]
  return p.owned && choose(p, tier)
}

/** Pays for the house from the burger bar's purse and takes the player there. */
export function buyBistro(s: Save): boolean {
  if (!canBuyBistro(s) || !pay(s.venues.burgers, BISTRO_HOUSE.price)) return false
  openBistro(s)
  return goTo(s, 'bistro')
}
/** Takes from each purse what the bill says. Only houses are paid from more than one. */
function payBill(s: Save, bill: Bill | null): boolean {
  if (!bill) return false
  for (const v of openVenues(s)) s.venues[v]!.coins -= bill[v] ?? 0
  return true
}
/** Pays for the third house from both purses at once and takes the player there. */
export function buySushiBar(s: Save): boolean {
  if (!payBill(s, sushiHouseBill(s))) return false
  openSushi(s)
  return goTo(s, 'sushi')
}
/** Pays for the fourth house from all three purses at once and takes the player there. */
export function buyPapillote(s: Save): boolean {
  if (!payBill(s, papilloteHouseBill(s))) return false
  openPapillote(s)
  return goTo(s, 'papillote')
}
export function goTo(s: Save, venue: Venue): boolean {
  if (venue === s.venue || !s.venues[venue]) return false
  s.venue = venue
  return true
}

/** Counts a cooked dish toward the next star. Returns true when a tier unlocks. */
export const addMastery = (b: Burgers, r: RecipeId, tier: Tier): boolean => practise(b.recipes[r], tier)

/** The game never ends in bankruptcy: tops coins up to a handful of burgers. Returns the gift. */
export function rescue(b: Burgers): number {
  const need = portionCost('burger') * 5
  const cookable = RECIPE_IDS.filter(r => b.recipes[r].owned).reduce((n, r) => n + portions(b, r), 0)
  if (cookable >= 5 || b.coins >= need) return 0
  const gift = need - b.coins
  b.coins = need
  return gift
}

// ---- Reading, field by field, since a file can contain anything

export const readName = (raw: unknown) => (typeof raw === 'string' ? raw.slice(0, 14) : '')
/** With a hat only when it is one of `hats`. */
export function readLook(raw: any, hats: HatId[] = []): Look {
  const look = newLook()
  for (const k of Object.keys(look) as LookPart[]) look[k] = int(raw?.[k], 0, 20)
  if (hats.includes(raw?.hat)) look.hat = raw.hat
  return look
}
function readGramophone(raw: any, owned: readonly RecordId[], at: Gramophone) {
  chooseRecord(owned, raw.gramophone, at)
  if (owned.includes(raw.playing)) at.playing = raw.playing
}
/** The burger bar of one player or of two, with the records that can play there. Null when it is not one at all. */
export function readBurgers(raw: any, owned: readonly RecordId[]): Burgers | null {
  if (typeof raw?.coins !== 'number') return null
  const b = newBurgers()
  b.coins = int(raw.coins, 0)
  b.shifts = int(raw.shifts, 0)
  for (const i of STOCK_IDS) b.stock[i] = int(raw.stock?.[i], 0)
  for (const u of UPGRADE_IDS) b.upgrades[u] = int(raw.upgrades?.[u], 0, UPGRADES[u].length)
  for (const r of RECIPE_IDS) {
    const p = b.recipes[r], q = raw.recipes?.[r]
    if (!q) continue
    p.owned = p.owned || q.owned === true
    p.onMenu = false
    p.onMenu = p.owned && q.onMenu === true && !menuFull(b)
    Object.assign(p, readMastery(q))
  }
  if (Array.isArray(raw.cooks)) {
    for (const r of raw.cooks.slice(0, COOKS.prices.length)) b.cooks.push(RECIPE_IDS.includes(r) && b.recipes[r as RecipeId].owned && !b.cooks.includes(r) ? r : null)
  }
  if (menuOf(b).length === 0) b.recipes.burger.onMenu = true
  readGramophone(raw, owned, b)
  return b
}
function readSave(raw: any): Save | null {
  if (!raw) return null
  const s = newSave(), { player, venues } = s, own = raw.player, records: unknown[] = Array.isArray(own?.records) ? own.records : []
  player.name = readName(own?.name)
  if (Array.isArray(own?.hats)) player.hats = HAT_IDS.filter(h => own.hats.includes(h))
  player.look = readLook(own?.look, player.hats)
  const bistro = readBistro(raw.venues?.bistro), sushi = readSushi(raw.venues?.sushi), papillote = readPapillote(raw.venues?.papillote)
  if (bistro) Object.assign(openBistro(s), bistro)
  if (bistro && sushi) Object.assign(openSushi(s)!, sushi)
  if (venues.sushi && papillote) Object.assign(openPapillote(s)!, papillote)
  // Only now is it known which venues are open, and so which records there can be.
  player.records = RECORD_IDS.filter(r => player.records.includes(r) || (records.includes(r) && offersRecord(s, r)))
  for (const v of ['bistro', 'sushi', 'papillote'] as const) if (venues[v]) readGramophone(raw.venues[v], player.records, venues[v])
  const burgers = readBurgers(raw.venues?.burgers, player.records)
  if (!burgers) return null
  venues.burgers = burgers
  if (openVenues(s).includes(raw.venue)) s.venue = raw.venue
  return s
}
/** Reads a saved game of any version up to this one. */
export function parseSave(json: string | null): Save | null {
  try {
    return json ? readSave(upgradeSave(JSON.parse(json))) : null
  } catch {
    return null
  }
}
