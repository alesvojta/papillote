/** Texts of the bistro. Only in Czech so far: the break and the names, the rest is still in the view. What leads to the bistro is already in src/i18n. */
import { cs } from '../i18n/cs'
import type { ItemId } from '../game/content'
import type { BistroItem, BistroUpgradeId, DishId } from './content'

const NEW: Record<Exclude<BistroItem, ItemId>, string> = { salmon: 'losos', lemon: 'citron', dill: 'kopr', chicken: 'kuře', zucchini: 'cuketa', pear: 'hruška', honey: 'med' }
export const itemName = (i: BistroItem) => i in NEW ? NEW[i as keyof typeof NEW] : cs.item[i as ItemId]
export const DISH: Record<DishId, string> = { salmon: 'Losos', vegetables: 'Zelenina', chicken: 'Kuře', pear: 'Hruška s medem' }
export const UPGRADE: Record<BistroUpgradeId, [name: string, effect: string]> = {
  pass: ['Delší linka', 'vejde se na ni o talíř víc'],
  oven: ['Větší trouba', 'upeče o balíček víc'],
  tray: ['Tác pro Reného', 'unese 3 talíře, přijdou i trojice'],
  table: ['Třetí stůl', 'víc hostů naráz'],
}
export const BREAK = {
  day: (n: number) => `U Reného, ${n}. směna`, open: 'Otevřít bistro', dishes: 'Jídla', stock: 'Zásoby', yours: 'Tvoje bistro',
  bake: (s: number) => `peče se ${s} s`, dessert: 'dezert po hlavním jídle',
  learned: (d: string) => `${d}: hosté si to můžou objednat. Dokup suroviny.`,
  empty: 'Nejdřív nakup suroviny aspoň na jednu porci.',
}
export const MISSING = { title: 'Tohle ti došlo', buy: 'Dokoupit za', note: 'Stojí to trojnásobek. Čas na balení zatím neběží.' }
