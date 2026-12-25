/** Texts of Papillote, included in the dictionaries of `src/i18n`. English is the source of truth. */
import { cs as buildCs, en as buildEn } from './buildTexts'
import { cs as feastCs, en as feastEn } from './feastTexts'
import { cs as criticCs, en as criticEn } from './criticTexts'
import { cs as guideCs, en as guideEn } from './guideTexts'
import { cs as reputationCs, en as reputationEn } from './reputationTexts'
import { cs as staffCs, en as staffEn } from './staffTexts'

export const en = {
  how: [
    '<b>You build the restaurant.</b> During the break you place stations, passes and tables. Shorter walks mean less waiting.',
    '<b>You compose the dishes</b> from four parts. The better they go together, the more guests pay. Tasting tells you.',
    '<b>Everybody likes something else.</b> The menu shows who comes next. Those who find their favourite add coins and wait longer.',
    '<b>The staff work on their own</b>, but a rush is too much for them. Tap anything gold to help, and a green dish to serve it. Taps queue up.',
    '<b>Only you can calm guests.</b> When their patience runs low, tap the heart. It works once at each table.',
    '<b>Content guests raise your reputation.</b> New stars bring more guests and unlock more things.',
    'Ingredients are paid for when a dish is cooked. Whoever leaves hungry pays nothing, whoever hardly waited leaves a tip.',
  ],
  open: 'Open Papillote', day: (n: number) => `Papillote, shift ${n}`,
  room: 'Your restaurant', build: buildEn, guide: guideEn,
  windows: { menu: 'Menu', compose: 'Cookbook', staff: 'Staff' }, staff: staffEn, reputation: reputationEn, critic: criticEn, feast: feastEn,
  missing: {
    station: 'You need a station that can cook your dishes.', pass: 'You need a pass, or the plates have nowhere to go.',
    table: 'You need at least one table.', menu: 'There is nothing on the menu yet.',
  },
}
export const cs: typeof en = {
  how: [
    '<b>Restauraci si stavíš.</b> O přestávce rozmístíš vybavení, výdej a stoly. Kratší cesty znamenají kratší čekání.',
    '<b>Jídla vymýšlíš</b> ze čtyř dílů. Čím líp k sobě ladí, tím víc host zaplatí. Prozradí ti to ochutnávka.',
    '<b>Každý má rád něco jiného.</b> V menu vidíš, kdo příště přijde. Kdo najde svoje, přidá mince a déle počká.',
    '<b>Personál pracuje sám</b>, ale nával nezvládne. Klepni na cokoli zlatého a pomůžeš, na zelené jídlo a doneseš ho. Můžeš si naklepat víc prací za sebou.',
    '<b>Uklidnit hosty umíš jen ty.</b> Když jim dochází trpělivost, klepni na srdce. U každého stolu to jde jednou.',
    '<b>Spokojení hosté zvedají pověst.</b> Nové hvězdy přivedou víc hostů a odemknou další věci.',
    'Suroviny se platí, až když se jídlo uvaří. Kdo odejde hladový, nezaplatí nic, kdo skoro nečekal, nechá spropitné.',
  ],
  open: 'Otevřít Papillote', day: (n: number) => `Papillote, ${n}. směna`,
  room: 'Tvoje restaurace', build: buildCs, guide: guideCs,
  windows: { menu: 'Menu', compose: 'Kuchařka', staff: 'Personál' }, staff: staffCs, reputation: reputationCs, critic: criticCs, feast: feastCs,
  missing: {
    station: 'Chybí vybavení, na kterém by šla uvařit tvoje jídla.', pass: 'Chybí výdej, talíře není kam dát.',
    table: 'Chybí aspoň jeden stůl.', menu: 'Na menu zatím nic není.',
  },
}
