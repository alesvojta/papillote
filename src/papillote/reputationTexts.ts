/** Texts about reputation and decoration in Papillote, part of `breakTexts.ts`. */
import type { Pleasure, Reason, Unlock } from './reputation'
import type { DecorKind } from './types'

type People = Extract<Unlock, 'sasha' | 'critic' | 'fast' | 'room1' | 'room2'>
export const en = {
  title: 'Reputation', of: (n: number) => `${n} of 5 stars`, next: 'The next star brings', nextShort: (n: number) => `Star ${n} brings`, more: 'About reputation',
  crowd: (n: number) => `About ${n} guests a minute will come.`, seats: 'More would come if there were more seats.',
  unlock: { sasha: 'Sasha, a second cook', critic: 'a visit from the critic', fast: 'faster equipment', room1: 'a bigger room', room2: 'the biggest room' } as Record<People, string>,
  fifth: 'Only the critic can give the fifth star.', critic: 'You can invite them once the menu is full.', fifthRow: 'given only by the critic', fifthGot: 'from the critic',
  about: 'What people say about you', aboutText: 'After a shift, every guest who got their dish praises you more or less. They never take a star back.',
  pleases: { wait: 'short waiting', harmony: 'dishes with three hearts', taste: 'favourites on the menu', decor: 'decoration by the table' },
  weight: { wait: 'counts most', harmony: 'counts a lot', taste: 'counts a lot', decor: 'counts a little' },
  hungry: 'Guests who leave hungry spoil it the most.', starts: 'from the start', got: 'yours',
  /** On the receipt: what raised it, and what lowered it. */
  up: { wait: 'Guests hardly had to wait.', harmony: 'Your dishes taste great together.', taste: 'Guests found their favourites.', decor: 'Guests like the decoration.' } as Record<Pleasure, string>,
  down: {
    wait: 'Guests waited too long.', harmony: 'Some dishes do not go well together.', taste: 'Few guests found their favourites.', decor: 'Tables lack decoration.',
    hungry: 'Some guests left hungry.', queue: 'Some gave up waiting for a table.',
  } as Record<Reason, string>,
  toNext: (n: number, sum: string) => `${sum} to star ${n}`, full: 'It cannot get any better.', steady: 'No change',
  newStar: 'A new star!', newStarTitle: (n: number) => (n === 5 ? 'Five stars!' : `Star number ${n}!`), newStarText: 'People talk about Papillote, and more guests will come. You also get:', fifthText: 'The critic has nothing left to wish for. More than that nobody can get.', goOn: 'Wonderful!',
  /** While building. */
  reach: {
    flowers: 'Please every table right beside them.', lamp: 'Pleases tables up to two squares away.', picture: 'Pleases the tables under it, two squares to each side.', carpet: 'Pleases tables that stand on it.',
  } as Record<DecorKind, string>,
  /** Next to the mark on squares from which a table would get something new. */
  mark: 'another table pleased', tableHas: (n: number) => `${n} of 3 kinds of decoration`,
}
export const cs: typeof en = {
  title: 'Pověst', of: n => `${n} z 5 hvězd`, next: 'Další hvězda přinese', nextShort: n => `${n}. hvězda přinese`, more: 'O pověsti',
  crowd: n => `Přijde asi ${n} hostů za minutu.`, seats: 'Přišlo by jich víc, kdyby si měli kam sednout.',
  unlock: { sasha: 'Saša, druhý kuchař', critic: 'návštěva kritika', fast: 'rychlejší vybavení', room1: 'větší místnost', room2: 'největší místnost' },
  fifth: 'Pátou hvězdu umí dát jen kritik.', critic: 'Pozvat půjde, až bude plné menu.', fifthRow: 'dává jen kritik', fifthGot: 'od kritika',
  about: 'Co se o tobě povídá', aboutText: 'Po směně tě každý najedený host víc nebo míň pochválí. Získanou hvězdu už ti nikdo nevezme.',
  pleases: { wait: 'krátké čekání', harmony: 'jídla se třemi srdíčky', taste: 'oblíbená jídla na menu', decor: 'výzdoba u stolu' },
  weight: { wait: 'váží nejvíc', harmony: 'váží hodně', taste: 'váží hodně', decor: 'váží trochu' },
  hungry: 'Nejvíc ji kazí hosté, kteří odejdou hladoví.', starts: 'od začátku', got: 'máš',
  up: { wait: 'Hosté skoro nemuseli čekat.', harmony: 'Jídla k sobě výborně ladí.', taste: 'Hosté našli, co mají rádi.', decor: 'Hostům se líbí výzdoba.' },
  down: {
    wait: 'Hosté čekali moc dlouho.', harmony: 'Některá jídla k sobě neladí.', taste: 'Na menu chybělo, co mají rádi.', decor: 'U stolů chybí výzdoba.',
    hungry: 'Někdo odešel hladový.', queue: 'Někdo se nedočkal stolu.',
  },
  toNext: (n, sum) => `do ${n}. hvězdy ${sum}`, full: 'Lepší už být nemůže.', steady: 'Beze změny',
  newStar: 'Nová hvězda!', newStarTitle: n => (n === 5 ? 'Pět hvězd!' : `${n}. hvězda!`), newStarText: 'O Papillote se povídá, přijde víc hostů. A navíc máš:', fifthText: 'Kritik nemá co vytknout. Víc už nikdo získat nemůže.', goOn: 'Paráda!',
  reach: {
    flowers: 'Potěší stoly, které stojí hned vedle.', lamp: 'Potěší stoly do dvou políček.', picture: 'Potěší stoly pod obrazem, na každou stranu dvě políčka.', carpet: 'Potěší stoly, které na něm stojí.',
  },
  mark: 'potěší další stůl', tableHas: n => `výzdoba: ${n} ze 3 druhů`,
}
