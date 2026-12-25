/** Texts of Papillote, included in the dictionaries of `src/i18n`. English is the source of truth. */
import type { SpecialId } from './dishes'
import type { MainId, MethodId, Parts, SeasoningId, SideId, StationKind } from './types'

const special: Record<SpecialId, string> = {
  svickova: 'Czech Sirloin in Cream Sauce', tartare: 'Steak Tartare on Garlic Toast', stroganoff: 'Beef Stroganoff', barbecue: 'Backyard Barbecue',
  sundayChicken: 'Sunday Roast Chicken', caesar: 'Chicken Caesar Salad', lemonChicken: 'Lemon Chicken',
  papillote: 'Salmon en Papillote', gravlax: 'Nordic Gravlax', sushi: 'Greetings from the Sushi Bar',
  bruschetta: 'Courgette Bruschetta', stuffed: 'Stuffed Courgette', pancakes: 'Courgette Potato Pancakes',
  scramble: 'Mushroom Scramble on Toast', risotto: 'Mushroom Risotto', kulajda: 'Creamy Mushroom and Dill Soup',
  pearCloud: 'Pear on a Cloud', breadPudding: 'Pear Bread Pudding', ricePudding: 'Pear Rice Pudding', pearSalad: 'Autumn Pear Salad',
}

export const en = {
  kind: { main: 'Main ingredient', method: 'Cooking', side: 'Side', seasoning: 'Seasoning' },
  main: { beef: 'beef', chicken: 'chicken', salmon: 'salmon', zucchini: 'courgette', mushroom: 'mushrooms', pear: 'pear' } as Record<MainId, string>,
  method: { pan: 'in a pan', baked: 'in the oven', grilled: 'on the grill', cold: 'cold' } as Record<MethodId, string>,
  side: { potato: 'potatoes', rice: 'rice', bread: 'bread', salad: 'salad', cream: 'cream' } as Record<SideId, string>,
  seasoning: { butter: 'butter', lemon: 'lemon', garlic: 'garlic', herbs: 'herbs', honey: 'honey' } as Record<SeasoningId, string>,
  station: { stove: 'stove', oven: 'oven', grill: 'grill', board: 'chopping board' } as Record<StationKind, string>,
  /** What `composedName` puts a dish name together from. */
  name: {
    cooked: {
      beef: { pan: 'Pan-Seared Steak', baked: 'Roast Beef', grilled: 'Grilled Beef', cold: 'Beef Carpaccio' },
      chicken: { pan: 'Pan-Fried Chicken', baked: 'Roast Chicken', grilled: 'Grilled Chicken', cold: 'Cold Chicken' },
      salmon: { pan: 'Pan-Seared Salmon', baked: 'Baked Salmon', grilled: 'Grilled Salmon', cold: 'Cured Salmon' },
      zucchini: { pan: 'Sautéed Courgette', baked: 'Baked Courgette', grilled: 'Grilled Courgette', cold: 'Courgette Carpaccio' },
      mushroom: { pan: 'Sautéed Mushrooms', baked: 'Roasted Mushrooms', grilled: 'Grilled Mushrooms', cold: 'Marinated Mushrooms' },
      pear: { pan: 'Caramelised Pear', baked: 'Baked Pear', grilled: 'Grilled Pear', cold: 'Fresh Pear' },
    } as Record<MainId, Record<MethodId, string>>,
    side: { potato: 'with Potatoes', rice: 'with Rice', bread: 'with Bread', salad: 'with Salad', cream: 'with Cream' } as Record<SideId, string>,
    sauce: 'in Cream Sauce', whipped: 'with Whipped Cream', inButter: 'in Butter',
    and: { butter: 'and Butter', lemon: 'and Lemon', garlic: 'and Garlic', herbs: 'and Herbs', honey: 'and Honey' } as Record<SeasoningId, string>,
    with: { butter: 'with Butter', lemon: 'with Lemon', garlic: 'with Garlic', herbs: 'with Herbs', honey: 'with Honey' } as Record<SeasoningId, string>,
  },
  special,
  price: 'guests pay', cost: 'ingredients', time: 'cooking', seconds: (s: number) => `${s} s`, range: (from: string, to: string) => `${from} to ${to}`,
  needs: 'needs', noStation: 'still missing', locked: 'You don’t have this yet',
  hearts: { 1: 'It doesn’t really go together', 2: 'It goes together well', 3: 'It goes together perfectly' },
  unknown: 'Taste it to find out how it goes together', partly: 'You already know some of the pairs',
  heartsLabel: (n: number) => `Harmony: ${n} of 3`, heartsRange: (from: number, to: number) => `Harmony: from ${from} to ${to}`,
  fits: 'fits', neutral: 'doesn’t matter', clashes: 'clashes', untasted: 'not tasted yet', pair: (a: string, b: string) => `${a} and ${b}`,
  taste: 'Taste', tasted: 'You know this one', noMoney: 'You don’t have enough coins for that',
  found: 'New in the cookbook!',
  book: 'Cookbook', bookCount: (n: number, all: number) => `${n} of ${all}`, bookAbout: 'Some combinations have a name of their own and earn more. Tasting will uncover them.', hidden: 'Not found yet',
  rename: 'Rename', renameTitle: 'What will you call it?', renameHint: 'Leave it empty to use the original name.', renameDone: 'Done',
  save: 'Save the dish',
}

export const cs: typeof en = {
  kind: { main: 'Hlavní surovina', method: 'Příprava', side: 'Příloha', seasoning: 'Dochucení' },
  main: { beef: 'hovězí', chicken: 'kuře', salmon: 'losos', zucchini: 'cuketa', mushroom: 'houby', pear: 'hruška' },
  method: { pan: 'na pánvi', baked: 'v troubě', grilled: 'na grilu', cold: 'za studena' },
  side: { potato: 'brambory', rice: 'rýže', bread: 'chléb', salad: 'salát', cream: 'smetana' },
  seasoning: { butter: 'máslo', lemon: 'citron', garlic: 'česnek', herbs: 'bylinky', honey: 'med' },
  station: { stove: 'sporák', oven: 'trouba', grill: 'gril', board: 'prkénko' },
  name: {
    cooked: {
      beef: { pan: 'Hovězí steak', baked: 'Pečené hovězí', grilled: 'Grilované hovězí', cold: 'Hovězí carpaccio' },
      chicken: { pan: 'Restované kuře', baked: 'Pečené kuře', grilled: 'Grilované kuře', cold: 'Studené kuře' },
      salmon: { pan: 'Restovaný losos', baked: 'Pečený losos', grilled: 'Grilovaný losos', cold: 'Marinovaný losos' },
      zucchini: { pan: 'Restovaná cuketa', baked: 'Pečená cuketa', grilled: 'Grilovaná cuketa', cold: 'Cuketové carpaccio' },
      mushroom: { pan: 'Restované houby', baked: 'Pečené houby', grilled: 'Grilované houby', cold: 'Marinované houby' },
      pear: { pan: 'Karamelizovaná hruška', baked: 'Pečená hruška', grilled: 'Grilovaná hruška', cold: 'Čerstvá hruška' },
    },
    side: { potato: 's bramborem', rice: 's rýží', bread: 's chlebem', salad: 'se salátem', cream: 'se smetanou' },
    sauce: 'na smetaně', whipped: 'se šlehačkou', inButter: 'na másle',
    and: { butter: 'a máslem', lemon: 'a citronem', garlic: 'a česnekem', herbs: 'a bylinkami', honey: 'a medem' },
    with: { butter: 's máslem', lemon: 's citronem', garlic: 's česnekem', herbs: 's bylinkami', honey: 's medem' },
  },
  special: {
    svickova: 'Svíčková na smetaně', tartare: 'Tatarák s topinkami', stroganoff: 'Hovězí Stroganov', barbecue: 'Grilovačka na zahradě',
    sundayChicken: 'Nedělní kuře', caesar: 'Caesar salát s kuřetem', lemonChicken: 'Kuře na citronu',
    papillote: 'Losos v papilotě', gravlax: 'Severský gravlax', sushi: 'Pozdrav ze sushi baru',
    bruschetta: 'Cuketová bruschetta', stuffed: 'Plněná cuketa', pancakes: 'Cuketové bramboráky',
    scramble: 'Smaženice', risotto: 'Houbové rizoto', kulajda: 'Kulajda',
    pearCloud: 'Hruška v peřince', breadPudding: 'Žemlovka s hruškami', ricePudding: 'Rýžový nákyp s hruškou', pearSalad: 'Podzimní hruškový salát',
  },
  price: 'host zaplatí', cost: 'suroviny', time: 'doba', seconds: s => `${s} s`, range: (from, to) => `${from} až ${to}`,
  needs: 'vybavení', noStation: 'zatím chybí', locked: 'Tohle zatím nemáš',
  hearts: { 1: 'Moc to k sobě nejde', 2: 'Jde to k sobě dobře', 3: 'Ladí to dokonale' },
  unknown: 'Ochutnej a poznáš, jak to k sobě jde', partly: 'Některé dvojice už znáš',
  heartsLabel: n => `Souhra: ${n} ze 3`, heartsRange: (from, to) => `Souhra: od ${from} do ${to}`,
  fits: 'ladí', neutral: 'je to jedno', clashes: 'neladí', untasted: 'ještě neochutnáno', pair: (a, b) => `${a} a ${b}`,
  taste: 'Ochutnat', tasted: 'Tohle už znáš', noMoney: 'Na to nemáš dost mincí',
  found: 'Novinka v kuchařce!',
  book: 'Kuchařka', bookCount: (n, all) => `${n} z ${all}`, bookAbout: 'Některé kombinace mají vlastní jméno a vydělají víc. Odhalí je ochutnávka.', hidden: 'Ještě neobjeveno',
  rename: 'Přejmenovat', renameTitle: 'Jak se to bude jmenovat?', renameHint: 'Když nic nenapíšeš, zůstane původní jméno.', renameDone: 'Hotovo',
  save: 'Uložit jídlo',
}

/**
 * A name made from the parts, for example „Pečený losos s bramborem a citronem“. What is fried in butter says so,
 * and cream becomes a sauce where it is cooked and whipped cream next to the sweet pear.
 */
export function composedName({ main, method, side, seasoning }: Parts, { name }: Pick<typeof en, 'name'>): string {
  const cooked = name.cooked[main][method]
  if (side === 'cream' && main !== 'pear' && (method === 'pan' || method === 'baked')) return `${cooked} ${name.sauce} ${name.with[seasoning]}`
  const beside = side === 'cream' && main === 'pear' ? name.whipped : name.side[side]
  return method === 'pan' && seasoning === 'butter' && side !== 'cream' ? `${cooked} ${name.inButter} ${beside}` : `${cooked} ${beside} ${name.and[seasoning]}`
}
