/** Texts of the menu, buying dish parts and kinds of guests in Papillote, included in the dictionaries of `src/i18n`. English is the source of truth. */
import { TASTE } from './content'
import type { GuestKind, StationKind } from './types'

const kinds = (n: number) => `${n} ${n === 1 ? 'dish' : 'dishes'}`
export const en = {
  coming: 'Who comes next', often: { most: 'mostly', many: 'quite a few', few: 'a few' },
  kind: { meat: 'Meat lovers', veggie: 'Vegetarians', sweet: 'Sweet tooths', hurry: 'In a hurry', gourmet: 'Gourmets' } as Record<GuestKind, string>,
  likes: {
    meat: 'They want beef or chicken.', veggie: 'They want courgette or mushrooms.', sweet: 'They want a dish with pear.',
    hurry: `They want it cooked within ${TASTE.quick}\u00a0s.`, gourmet: 'They want a dish with three hearts.',
  } as Record<GuestKind, string>,
  has: (n: number) => `${kinds(n)} for them`, perhaps: 'maybe something', none: 'nothing for them',
  reward: (sum: string) => `Guests who find their favourite add ${sum} and wait more patiently.`,
  likedBy: 'who likes it', menu: 'On the menu', free: 'Free place', place: 'Another place', later: 'Later',
  dishes: 'Your dishes', compose: 'Create a new one', nothing: 'You have no dishes yet. Create your first one.',
  offer: 'Put on the menu', withdraw: 'Take off the menu', on: 'on the menu', remove: 'Delete the dish',
  missing: (s: StationKind) => `needs ${{ stove: 'a stove', oven: 'an oven', grill: 'a grill', board: 'a chopping board' }[s]}`,
  cannot: (dish: string, s: StationKind) => `${dish} needs ${{ stove: 'a stove', oven: 'an oven', grill: 'a grill', board: 'a chopping board' }[s]}, and there is none in the room.`,
  full: 'The menu is full. Take something off first.', poor: 'You don’t have enough coins for that.',
  bought: 'The menu has another place.',
  saved: 'Saved, and it is on the menu.', savedOnly: 'Saved. The menu is full, so it waits among your dishes.', savedAside: 'Saved.', tooMany: 'You have too many dishes. Delete one first.',
  deleteTitle: (dish: string) => `Delete “${dish}”?`, deleteText: 'You can compose it again at any time. What you know from tasting stays.', deleteYes: 'Delete',
  buy: (parts: string) => `Buy: ${parts}`, already: 'Already saved',
  alert: 'Something on the menu cannot be cooked',
}
const STATION: Record<StationKind, string> = { stove: 'sporák', oven: 'trouba', grill: 'gril', board: 'prkénko' }
export const cs: typeof en = {
  coming: 'Kdo příště přijde', often: { most: 'hlavně', many: 'dost', few: 'jen pár' },
  kind: { meat: 'Masožrouti', veggie: 'Vegetariáni', sweet: 'Mlsouni', hurry: 'Spěchálkové', gourmet: 'Labužníci' },
  likes: {
    meat: 'Chtějí hovězí nebo kuře.', veggie: 'Chtějí cuketu nebo houby.', sweet: 'Chtějí něco s hruškou.',
    hurry: `Chtějí jídlo hotové do ${TASTE.quick}\u00a0s.`, gourmet: 'Chtějí jídlo se třemi srdíčky.',
  },
  has: n => `${n} ${n === 1 ? 'jídlo' : n < 5 ? 'jídla' : 'jídel'} pro ně`, perhaps: 'možná něco', none: 'nic pro ně',
  reward: sum => `Kdo najde na menu svoje, přidá ${sum} a má víc trpělivosti.`,
  likedBy: 'komu chutná', menu: 'Na menu', free: 'Volné místo', place: 'Další místo', later: 'Později',
  dishes: 'Tvoje jídla', compose: 'Vymyslet nové', nothing: 'Zatím nemáš žádné jídlo. Vymysli si první.',
  offer: 'Dát na menu', withdraw: 'Sundat z menu', on: 'na menu', remove: 'Smazat jídlo',
  missing: s => `chybí ${STATION[s]}`,
  cannot: (dish, s) => `${dish}: v místnosti chybí ${STATION[s]}.`,
  full: 'Menu je plné. Nejdřív z něj něco sundej.', poor: 'Na to nemáš dost mincí.',
  bought: 'Na menu je další místo.',
  saved: 'Uloženo a je na menu.', savedOnly: 'Uloženo. Menu je plné, čeká mezi tvými jídly.', savedAside: 'Uloženo.', tooMany: 'Máš moc jídel. Nejdřív nějaké smaž.',
  deleteTitle: dish => `Smazat „${dish}“?`, deleteText: 'Kdykoli ho můžeš vymyslet znovu. Co víš z ochutnávek, to ti zůstane.', deleteYes: 'Smazat',
  buy: parts => `Koupit: ${parts}`, already: 'Tohle jídlo už máš',
  alert: 'Něco z menu není na čem uvařit',
}
