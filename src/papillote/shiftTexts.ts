import type { Advice } from './advice'
import type { ItemKind, StaffId, Skills } from './types'

/** Texts of Papillote, included in the dictionaries of `src/i18n`. English is the source of truth. */
const EN = {
  thing: { stove: 'stove', oven: 'oven', grill: 'grill', board: 'chopping board', pass: 'pass', table2: 'table for two', table4: 'table for four', table6: 'table for six' } as Record<ItemKind, string>,
  person: { rene: 'René', vendy: 'Vendy', sasha: 'Sasha' } satisfies Record<StaffId, string>,
  skill: { cook: 'cooking', walk: 'walking', hands: 'carrying plates', table: 'tables' } satisfies Record<keyof Skills, string>,
}
const CS = {
  // All of them the same in the nominative and in the accusative, except the oven.
  thing: { stove: 'sporák', oven: 'troubu', grill: 'gril', board: 'prkénko', pass: 'výdej', table2: 'stůl pro dva', table4: 'stůl pro čtyři', table6: 'stůl pro šest' } as Record<ItemKind, string>,
  person: { rene: 'Reného', vendy: 'Vendy', sasha: 'Sašu' } satisfies Record<StaffId, string>,
  skill: { cook: 'vaření', walk: 'chůze', hands: 'nošení talířů', table: 'práce u stolu' } satisfies Record<keyof Skills, string>,
}
const long = (seconds: number, one: (n: number) => string, many: (n: number) => string) => seconds < 90 ? one(Math.max(1, Math.round(seconds))) : many(Math.round(seconds / 60))
const enLong = (s: number) => long(s, n => `${n} ${n === 1 ? 'second' : 'seconds'}`, n => `${n} minutes`)
const csLong = (s: number) => long(s, n => `${n} ${n === 1 ? 'sekundu' : n < 5 ? 'sekundy' : 'sekund'}`, n => `${n} ${n < 5 ? 'minuty' : 'minut'}`)

/** One or two sentences for the receipt. Czech here must not presume the gender of the player. */
function enAdvice(a: Advice): string {
  const waited = `Guests waited ${enLong(a.wait)} in all`
  switch (a.why) {
    case 'praise': return `Wonderful shift, nothing held you up! A guest waited just ${enLong(a.wait)} on average.`
    case 'station': {
      const menu = 'put more dishes on the menu that are made another way', it = a.how === 'faster' ? `a faster ${EN.thing[a.kind]}` : `another ${EN.thing[a.kind]}`
      return `${waited} because the ${EN.thing[a.kind]} was taken. ${a.how === 'menu' ? capital(menu) : a.saveUp ? `Save up for ${it}${a.others ? ` and ${menu} until then` : ''}` : `${capital(it)} would help`}.`
    }
    case 'pass': return `The pass was full and there was nowhere to put cooked dishes. ${a.saveUp ? 'Save up for' : 'Buy'} ${a.how === 'buy' ? 'one more' : 'a bigger one'}.`
    case 'table': case 'size': {
      const what = a.why === 'size' ? `${waited} outside, although there was a free table: it was too small for them.` : `${waited} because all tables were taken.`
      return `${what} ${a.how === 'extend' ? `${a.saveUp ? 'Save up for a bigger room' : 'Make the room bigger'}, so that more tables fit in` : a.saveUp ? `Save up for a ${EN.thing[a.kind]}${a.instead ? ' to replace a smaller one' : ''}` : a.instead ? `Replace a smaller table with a ${EN.thing[a.kind]}` : `Add a ${EN.thing[a.kind]}`}.`
    }
    case 'walk': return `${a.whose === 'cook' ? 'The way from the kitchen to the pass is too long' : 'René has too long a way from the pass to the tables'}, ${Math.round(a.steps)} squares on average. Move the ${isTableKind(a.move.to.kind) ? 'farthest table closer to the pass' : a.move.to.kind === 'pass' ? `pass closer to the ${a.whose === 'cook' ? 'stations' : 'tables'}` : `${EN.thing[a.move.to.kind]} closer to the pass`}.`
    default: {
      const what = { cook: `${waited} because there were not enough hands to cook.`, carry: `${waited} for plates that nobody had time to bring.`, order: `${waited} before somebody took their order.`, clear: `${waited} for a table because nobody had time to clear it.` }[a.why]
      const help = { cook: 'cook too when it gets busy', carry: 'take plates from the pass too', order: 'take orders too', clear: 'clear tables too' }[a.why]
      const train = a.train && `send ${EN.person[a.train.id]} on a course in ${EN.skill[a.train.skill]}`
      return `${what} ${capital([a.help && help, train].filter(Boolean).join(', or '))}.`
    }
  }
}
function csAdvice(a: Advice): string {
  const waited = `Hosté čekali dohromady ${csLong(a.wait)}`
  switch (a.why) {
    case 'praise': return `Nádherná směna, nic nevázlo! Každý host čekal průměrně jen ${csLong(a.wait)}.`
    case 'station': {
      const menu = 'dej na menu víc jídel, která se připravují jinak', nominative = a.kind === 'oven' ? 'trouba' : CS.thing[a.kind], such = a.how === 'faster' ? 'rychlejší' : 'další'
      return `${waited} na ${a.kind === 'oven' ? 'volnou troubu' : a.kind === 'board' ? 'volné prkénko' : `volný ${CS.thing[a.kind]}`}. ${a.how === 'menu' ? capital(menu) : a.saveUp ? `Našetři si na ${such} ${CS.thing[a.kind]}${a.others ? ` a zatím ${menu}` : ''}` : `Pomůže ${such} ${nominative}`}.`
    }
    case 'pass': return `Výdej byl plný a hotová jídla nebylo kam dát. ${a.saveUp ? 'Našetři si na' : 'Kup'} ${a.how === 'buy' ? 'další' : 'větší'}.`
    case 'table': case 'size': {
      const what = a.why === 'size' ? `${waited} venku, i když byl volný stůl: nevešli se k němu.` : `${waited}, protože byly všechny stoly obsazené.`
      return `${what} ${a.how === 'extend' ? `${a.saveUp ? 'Našetři si na větší místnost' : 'Zvětši místnost'}, ať se stolů vejde víc` : a.saveUp ? `Našetři si na ${CS.thing[a.kind]}${a.instead ? ' místo menšího' : ''}` : a.instead ? `Vyměň menší stůl za ${CS.thing[a.kind]}` : `Přidej ${CS.thing[a.kind]}`}.`
    }
    case 'walk': return `${a.whose === 'cook' ? 'Z kuchyně je to k výdeji moc daleko' : 'René to má od výdeje ke stolům moc daleko'}, průměrně ${squares(a.steps)}. Přesuň ${isTableKind(a.move.to.kind) ? 'nejvzdálenější stůl blíž k výdeji' : a.move.to.kind === 'pass' ? `výdej blíž ${a.whose === 'cook' ? 'k vybavení' : 'ke stolům'}` : `${CS.thing[a.move.to.kind]} blíž k výdeji`}.`
    default: {
      const what = { cook: `${waited}, protože na vaření nebylo dost rukou.`, carry: `${waited} na talíře, které neměl kdo donést.`, order: `${waited}, než si někdo přišel pro objednávku.`, clear: `${waited} na stůl, který neměl kdo uklidit.` }[a.why]
      const help = { cook: 'v návalu vař taky', carry: 'nos talíře z výdeje taky', order: 'přijímej objednávky taky', clear: 'uklízej stoly taky' }[a.why]
      const train = a.train && `pošli ${CS.person[a.train.id]} na školení ${CS.skill[a.train.skill]}`
      return `${what} ${capital([a.help && help, train].filter(Boolean).join(', nebo '))}.`
    }
  }
}
const isTableKind = (k: ItemKind) => k.startsWith('table')
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const squares = (n: number) => { const r = Math.round(n); return `${r} ${r === 1 ? 'políčko' : r < 5 ? 'políčka' : 'políček'}` }

export const en = {
  advice: enAdvice,
  order: 'Take the order', clear: 'Clear the table', calm: 'Calm the guests', cook: 'Cook', carry: 'Take the food', cancel: 'Call off',
  yourPlan: 'Your jobs', noPlan: 'Tap where help is needed', staff: 'Staff', name: { rene: 'René', vendy: 'Vendy', sasha: 'Sasha' } as Record<StaffId, string>,
  /** Jobs in the list of the player's plans. */
  todo: { order: 'order', clear: 'clear', calm: 'calm', cook: 'cook', carry: 'serve' },
  /** What the staff do: on the way to a job, at it, and bringing the result. */
  doing: {
    order: { go: 'going to guests', work: 'taking orders' }, clear: { go: 'going to clear', work: 'clearing' },
    cook: { go: 'going to cook', work: 'cooking', bring: 'to the pass' }, carry: { go: 'going for food', bring: 'serving' }, full: 'pass is full', idle: 'free',
  }, rush: 'Rush!', closingSoon: 'Closing soon. Seated guests can finish their meal', closed: 'We are closed, the last guests are finishing',
  refused: { nothing: 'Nothing to do here right now', taken: 'Somebody is already on it', calmed: 'Words will not help any more, they want their food', plansFull: 'You cannot plan more at once' },
  summary: { served: 'Guests fed', lost: 'Left hungry', tips: (coins: string): string => `with ${coins} in tips for quick service`, spent: 'Ingredients', total: 'Earned' },
  trial: {
    title: 'Papillote: trial shift',
    how: [
      '<b>René</b> takes orders, serves and clears. <b>Vendy</b> and <b>Sasha</b> cook. They manage quiet moments, but not a rush.',
      '<b>You can do everything.</b> Tap a notepad to take an order, a dish above a table to cook it, and a pass to serve what stands there.',
      '<b>Only you can calm guests</b> when their patience runs low, once at each table.',
      'Tap several places and you do them <b>one after another</b>. Tap again to call one off. Nobody else does what you have planned.',
      'Gold marks work nobody has taken yet, green a dish ready to be served. A small face shows who is already on it.',
    ],
    start: 'Small room', grown: 'Big room',
  },
}
export const cs: typeof en = {
  advice: csAdvice,
  order: 'Přijmout objednávku', clear: 'Uklidit stůl', calm: 'Uklidnit hosty', cook: 'Uvařit', carry: 'Donést jídlo', cancel: 'Zrušit',
  yourPlan: 'Tvoje práce', noPlan: 'Klepni, kde je potřeba pomoct', staff: 'Personál', name: { rene: 'René', vendy: 'Vendy', sasha: 'Saša' },
  todo: { order: 'zapsat', clear: 'uklidit', calm: 'uklidnit', cook: 'uvařit', carry: 'donést' },
  doing: {
    order: { go: 'jde k hostům', work: 'zapisuje' }, clear: { go: 'jde uklidit', work: 'uklízí' },
    cook: { go: 'jde vařit', work: 'vaří', bring: 'k výdeji' }, carry: { go: 'jde pro jídlo', bring: 'nese jídlo' }, full: 'výdej je plný', idle: 'má volno',
  }, rush: 'Nával!', closingSoon: 'Za chvíli zavíráme. Kdo už sedí, v klidu dojí', closed: 'Zavřeno, poslední hosté dojídají',
  refused: { nothing: 'Tady teď není co dělat', taken: 'Tohle už někdo dělá', calmed: 'Slova už nepomůžou, chtějí jídlo', plansFull: 'Víc si toho najednou nenaplánuješ' },
  summary: { served: 'Najedení hosté', lost: 'Odešli hladoví', tips: coins => `z toho ${coins} spropitné za rychlost`, spent: 'Suroviny', total: 'Výdělek' },
  trial: {
    title: 'Papillote: zkušební směna',
    how: [
      '<b>René</b> přijímá objednávky, nosí a uklízí. <b>Vendy</b> a <b>Saša</b> vaří. V klidu to zvládnou, v návalu ne.',
      '<b>Ty umíš všechno.</b> Klepnutím na bloček přijmeš objednávku, na jídlo nad stolem ho uvaříš a na výdej odneseš, co tam stojí.',
      '<b>Uklidnit hosty umíš jen ty</b>, když jim dochází trpělivost. U každého stolu jednou.',
      'Klepni na víc míst a uděláš je <b>jedno po druhém</b>. Dalším klepnutím práci zrušíš. Co máš v plánu, to nikdo jiný neudělá.',
      'Zlatá je práce, kterou zatím nikdo nemá, zelené je jídlo hotové k donesení. Malý obličej ukazuje, kdo už na tom dělá.',
    ],
    start: 'Malá místnost', grown: 'Velká místnost',
  },
}
