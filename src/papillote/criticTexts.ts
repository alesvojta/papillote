/** Texts about the critic in Papillote, part of `breakTexts.ts`. */
import type { Mark } from './critic'

/** What a verdict is explained with: dishes brought, the share of patience, hearts, kinds of decoration, the weakest dish, and how much it takes. */
export interface Facts { fed: number; dishes: number; wait: string; hearts: number; decor: number; weakest: string; needsWait: string; needsHearts: number; needsDecor: number }
export const en = {
  percent: (n: number) => `${n}%`, title: 'The critic', invite: 'Invite the critic', call: 'Tap to invite them.', send: 'Invite to the next shift', off: 'Call it off',
  about: 'They come during an ordinary shift, order three different dishes and look at three things:',
  wants: {
    wait: (least: string) => `<b>Waiting.</b> When they leave, at least ${least} of their patience must be left. You can calm them once, like anybody else.`,
    harmony: (least: number, all: number) => `<b>Dishes.</b> The three they choose from the menu need at least ${least} hearts out of ${all} together.`,
    decor: (least: number) => `<b>Decoration.</b> There must be at least ${least} different kinds by their table.`,
  },
  free: 'If they are not content, you lose nothing and can invite them again.',
  coming: 'The critic comes in the next shift.', due: 'with the critic', waits: 'The critic will come once the menu is full.',
  menu: (now: number, all: number) => `First fill the menu with dishes you can cook. You have ${now} of ${all}.`,
  arrived: 'The critic is here! Look after them first', left: 'The critic is leaving. You will read the verdict on the receipt',
  passed: 'The critic is delighted!', passedText: 'The fifth star is yours.', failed: 'No star from the critic yet',
  mark: { wait: 'Patience', harmony: 'Hearts', decor: 'Decoration' } as Record<Mark, string>,
  why: {
    table: () => 'They found no free table. Add one more, or clear the tables sooner.',
    hungry: f => `${f.fed ? `They got only ${f.fed} of ${f.dishes} dishes` : 'They got nothing to eat'} and ran out of patience. Cook and serve for the table with the gold bubble first.`,
    wait: f => `They waited too long: ${f.wait} of their patience was left and they want at least ${f.needsWait}. Serve them first, and calm them when they get impatient.`,
    harmony: f => `The dishes had ${f.hearts} hearts together and they want at least ${f.needsHearts}. The weakest was “${f.weakest}”. Improve it, or take it off the menu.`,
    decor: f => `There ${f.decor ? 'was only one kind of decoration' : 'was no decoration'} by their table and they want at least ${f.needsDecor}. Add flowers, a lamp, a picture or a carpet.`,
  } as Record<'table' | 'hungry' | Mark, (f: Facts) => string>,
}
export const cs: typeof en = {
  percent: n => `${n}\u00a0%`, title: 'Kritik', invite: 'Pozvat kritika', call: 'Klepni a pozvi ho.', send: 'Pozvat na příští směnu', off: 'Zrušit pozvání',
  about: 'Přijde během běžné směny, objedná si tři různá jídla a sleduje tři věci:',
  wants: {
    wait: least => `<b>Čekání.</b> Až bude odcházet, musí mu zbývat aspoň ${least} trpělivosti. Jednou ho můžeš uklidnit jako každého jiného.`,
    harmony: (least, all) => `<b>Jídla.</b> Tři, která si z menu vybere, musí mít dohromady aspoň ${least} srdíček z ${all}.`,
    decor: least => `<b>Výzdoba.</b> U jeho stolu musí být aspoň ${least} různé druhy.`,
  },
  free: 'Když spokojený nebude, o nic nepřijdeš a můžeš ho pozvat znovu.',
  coming: 'Kritik přijde v příští směně.', due: 'přijde kritik', waits: 'Kritik přijde, až bude plné menu.',
  menu: (now, all) => `Nejdřív zaplň menu jídly, která jde uvařit. Máš ${now} ze ${all}.`,
  arrived: 'Přišel kritik! Postarej se hlavně o něj', left: 'Kritik odchází. Jak se rozhodl, bude ve vyúčtování',
  passed: 'Kritik je nadšený!', passedText: 'Pátá hvězda je tvoje.', failed: 'Kritik hvězdu zatím nedal',
  mark: { wait: 'Trpělivost', harmony: 'Srdíčka', decor: 'Výzdoba' },
  why: {
    table: () => 'Nenašel volný stůl. Přidej další, nebo stoly dřív uklízej.',
    hungry: f => `${f.fed ? `Dostal jen ${f.fed} ze ${f.dishes} jídel` : 'Nedostal nic k jídlu'} a došla mu trpělivost. Vař a nos nejdřív ke stolu se zlatou bublinou.`,
    wait: f => `Čekal moc dlouho: zbylo mu ${f.wait} trpělivosti a chce aspoň ${f.needsWait}. Obsluž ho jako prvního, a když bude netrpělivý, uklidni ho.`,
    harmony: f => `Jídla měla dohromady ${f.hearts} ${f.hearts < 5 ? 'srdíčka' : 'srdíček'} a chce aspoň ${f.needsHearts}. Nejslabší bylo „${f.weakest}“. Vylepši ho, nebo ho vyřaď z menu.`,
    decor: f => `U jeho stolu ${f.decor ? 'byl jen jeden druh výzdoby' : 'nebyla žádná výzdoba'} a chce aspoň ${f.needsDecor}. Přidej květiny, lampu, obraz nebo koberec.`,
  },
}
