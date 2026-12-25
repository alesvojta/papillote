import type { BistroItem, BistroUpgradeId, DishId } from '../bistro/content'
import type { Refusal as BistroRefusal } from '../bistro/shift'
import type { ItemId, RecipeId, RecordId, StockId, UpgradeId } from '../game/content'
import type { Refusal } from '../game/shift'
import { cs as breakTexts } from '../papillote/breakTexts'
import { cs as dishesTexts } from '../papillote/dishesTexts'
import { cs as menuTexts } from '../papillote/menuTexts'
import { cs as shiftTexts } from '../papillote/shiftTexts'
import type { SushiStockId, SushiUpgradeId } from '../sushi/content'
import type { Dictionary } from './en'

const item: Record<ItemId, string> = {
  bunBottom: 'spodní houska', bunTop: 'vrchní houska', patty: 'maso', lettuce: 'salát', cheese: 'sýr',
  tomato: 'rajče', fish: 'ryba', onion: 'cibule', sauce: 'tatarka', potato: 'brambora', oil: 'olej', salt: 'sůl',
  mushroom: 'houba', carrot: 'mrkev', egg: 'vejce', garlic: 'česnek', cabbage: 'zelí', apple: 'jablko',
  butter: 'máslo', vinegar: 'ocet', sugar: 'cukr',
  flour: 'mouka', milk: 'mléko', strawberry: 'jahoda', iceCream: 'zmrzlina', bacon: 'slanina', raspberry: 'malina', ham: 'šunka',
}
const stock: Record<StockId, string> = { ...item, bun: 'houska' }
const recipe: Record<RecipeId, string> = {
  burger: 'Burger', fries: 'Hranolky', cheeseburger: 'Cheeseburger', fishburger: 'Rybí burger',
  onionRings: 'Cibulové kroužky', milkshake: 'Jahodový koktejl', mushroomburger: 'Houbový burger', farmburger: 'Farmářský burger',
}
const upgrade: Record<UpgradeId, [name: string, effect: string]> = {
  boots: ['Rychlé boty', 'chodíš o 20 % rychleji'],
  clock: ['Klidná ruka', 'o 15 % víc času na vaření'],
  stools: ['Pohodlné židle', 'hosté vydrží o 15 % déle'],
  tray: ['Tác', 'uneseš dva talíře'],
  seat: ['Čtvrté místo', 'o jednoho hosta víc naráz'],
}
const record: Record<RecordId, [name: string, effect: string]> = {
  tiptoe: ['Po špičkách', 'rozverná polka, před koncem poskočí výš'],
  swing: ['Swing v kuchyni', 'kavárenský swing s kráčejícím kontrabasem'],
  bossa: ['Papírová bossa', 'měkká a houpavá, ze všech nejklidnější'],
  valse: ['Valčík v papilotě', 'roztočený francouzský valčík s harmonikou'],
  manouche: ['Swing pro Reného', 'pařížský swing se svižnými kytarami a klarinetem'],
  tango: ['Tango při svíčkách', 'pomalé a dramatické, na pozdní večer'],
  festival: ['Slavnost za rohem', 'letní slavnost s flétnou a bubny taiko'],
  sticks: ['Hůlky na útěku', 'koto utíká a šamisen ho honí kolem pultu'],
  train: ['Poslední vlak ze Šibuje', 'noční Tokio, samý neon a funková basa'],
  round: ['Podej to dál', 'melodie koluje a nástroje se honí dokola'],
  secret: ['Tajná přísada', 'potutelná špionáž s lusknutím prstů'],
  lanterns: ['Stůl pro pět', 'tichý noční jazz s vibrafonem, na pět dob'],
}
const refused: Record<Refusal, string> = {
  counterFull: 'Linka je plná', handsFull: 'Máš plné ruce', emptyHands: 'Nic neneseš',
  notOrdered: 'Tohle si teď nikdo neobjednal, polož to na linku', noMoney: 'Na to nemáš dost mincí', missing: 'Chybí',
}
/** The number never ends a line without its word. */
const shiftCount = (n: number) => `${n}\u00a0${n === 1 ? 'směna' : n > 1 && n < 5 ? 'směny' : 'směn'}`

const bistroItem: Record<BistroItem, string> = {
  ...item, salmon: 'losos', lemon: 'citron', dill: 'kopr', chicken: 'kuře', zucchini: 'cuketa', pear: 'hruška', honey: 'med',
}
const dish: Record<DishId, string> = { salmon: 'Losos', vegetables: 'Zelenina', chicken: 'Kuře', pear: 'Hruška s medem' }
const bistroUpgrade: Record<BistroUpgradeId, [name: string, effect: string]> = {
  pass: ['Delší linka', 'vejde se na ni o talíř víc'],
  oven: ['Větší trouba', 'upeče o balíček víc'],
  tray: ['Tác pro Reného', 'unese 3 talíře, přijdou i trojice'],
  table: ['Třetí stůl', 'víc hostů naráz'],
}
const bistroRefused: Record<BistroRefusal, string> = {
  passFull: 'Na lince není místo, zavolej Reného', notDone: 'Ještě se peče', nothingReady: 'René nemá co odnést', nothingWanted: 'Teď není co balit', noMoney: refused.noMoney,
}
const sushiItem: Record<SushiStockId, string> = { rice: 'rýže', nori: 'řasa', cucumber: 'okurka', salmon: 'losos', avocado: 'avokádo', shrimp: 'kreveta', tuna: 'tuňák' }
const sushiUpgrade: Record<SushiUpgradeId, [name: string, effect: string]> = {
  cat: ['Kočka pro štěstí', 'větší bonus za komínek'],
  stools: ['Další stolička', 'o jednoho hosta víc naráz'],
  covers: ['Poklopy', 'čerstvé o kolečko déle'],
  knife: ['Ostřejší nůž', 'odpustí ti i méně přesný řez'],
}

export const cs: Dictionary = {
  thousands: '\u202f',
  item, stock, recipe, upgrade, record, refused,
  audio: {
    music: { on: 'Hudba hraje', off: 'Hudba je vypnutá' },
    effects: { on: 'Zvuky jsou zapnuté', off: 'Zvuky jsou vypnuté' },
  },
  dialog: { cancel: 'Zpět', ok: 'Rozumím' },
  settings: { title: 'Nastavení', language: 'Jazyk', music: 'Hudba', effects: 'Zvuky', done: 'Hotovo', version: 'Verze' },
  gramophone: {
    title: 'Gramofon', mix: 'Každou směnu jiná deska', mixLocked: 'Střídat půjde od dvou desek', chosen: 'na gramofonu', choose: 'Pustit',
    sample: 'Ukázka', stopSample: 'Zastavit', buy: 'Koupit', close: 'Zavřít',
  },
  shop: { title: 'Obchod' },
  wardrobe: {
    title: 'Čepice a vzhled', about: 'Čepici koupíš jednou a nosíš ji ve všech svých podnicích.',
    hat: { dotted: 'Puntíkatý šátek', baseball: 'Kšiltovka', cap: 'Nízká čepice', beret: 'Baret', pillbox: 'Čapka poslíčka', toque: 'Vysoká čepice', parcel: 'Papilota', stars: 'Pětihvězdičková', cover: 'Stříbrný poklop' }, wear: 'Nasadit', worn: 'na hlavě',
  },
  cooks: {
    title: 'Kuchaři', names: ['Vendy', 'Saša'], hire: 'Najmout',
    about: 'Vaří sami, když si jejich jídlo někdo objedná. Talíř odneseš ty.',
    rules: ['S každým kuchařem chodí <b>víc hostů</b>.', 'Vaří pomaleji než ty a <b>za základní cenu</b>.', 'Berou <b>suroviny z tvých zásob</b>.'],
    price: 'Platí se jen jednou.', dayOff: 'Volno', resting: 'má volno', cooking: (dish: string) => `vaří: ${dish}`, later: (name: string) => `Nejdřív najmi: ${name}`,
    busy: (name: string) => `Tohle vaří ${name}`, share: 'Uvařili kuchaři',
  },
  tier: { 1: 'Učeň', 2: 'Podle postupu', 3: 'Zpaměti', 4: 'Mistr' },
  tierInfo: {
    1: 's receptem, pořadí je jedno',
    2: 's receptem, ale ve správném pořadí',
    3: 'bez receptu, pořadí je jedno, prohazování',
    4: 'bez receptu, v pořadí, výběr prohazuje',
  },
  title: {
    tagline: 'restaurace, kde se nestíhá',
    how: [
      '<b>Klikni na lístek</b> s objednávkou. Dojdeš ke stolu a otevře se kuchařka.',
      '<b>Naklikej suroviny</b> podle receptu, než vyprší čas.',
      '<b>Klikni na hotový talíř</b> a potom <b>na výdej</b>. Kliknutí se řadí za sebe.',
      '<b>Dokud je lístek zlatý</b>, dostaneš za jídlo až o 30 % víc. Bonus ale postupně klesá.',
      'Po směně nakup suroviny, recepty a vylepšení.',
    ],
    howTitle: 'Jak se hraje', gotIt: 'Rozumím', newGame: 'Nová hra', play: 'Hrát', start: 'Začít vařit',
    slot: (n: number) => `Pozice ${n}`, edit: 'Upravit', export: 'Do souboru', delete: 'Smazat',
    fromFile: 'nahrát ze souboru', badFile: 'V tomhle souboru není uložená hra', badFileText: 'Vyber soubor, který vznikl tlačítkem Do souboru.',
    newer: 'Uloženo novější verzí hry', newerText: 'Tahle stránka je ještě starší. Obnov ji a hra půjde otevřít. O nic nepřijdeš.',
    deleteTitle: (name: string) => `Smazat hru „${name}“?`, deleteText: 'Přijdeš o všechny mince, recepty, vylepšení i desky. Nejde to vrátit.',
    who: 'Kdo bude vařit?', name: 'Jméno', skin: 'Pleť', hair: 'Vlasy', cut: 'Účes', scarf: 'Šátek', shirt: 'Tričko',
    cuts: ['krátké', 'dlouhé', 'drdoly'], cancel: 'Zpět', done: 'Hotovo',
  },
  break: {
    title: 'Přestávka', slots: 'Uložené pozice', open: 'Otevřít burgrárnu', menu: 'Menu', others: 'Další recepty', stock: 'Zásoby pro menu', upgrades: 'Vylepšení', yours: 'Tvoje burgrárna',
    addToMenu: 'Dát na menu', takeOff: 'Sundat', freeSlot: 'Přidat recept',
    menuFull: (n: number) => `Na menu se vejdou ${n} recepty. Nejdřív jeden sundej.`, lastOne: 'Aspoň jeden recept musí na menu zůstat.',
    learned: (r: string) => `Nový recept na menu: ${r}. Dokup suroviny.`,
    learnedFull: (r: string) => `${r}: už to umíš. Menu je plné, nejdřív něco sundej.`,
    portions: (n: number) => `zásoby na ${n}×`,
    addPortions: (n: number, price: string) => `+${n} porcí za ${price}`, learn: 'Naučit se',
    maxed: 'hotovo', day: (n: number) => `Burgrárna, ${n}. směna`, shift: (n: number) => `${n}. směna`,
    toNext: (n: number) => `★ za ${n}×`,
    rescue: (sum: string) => `Soused ti půjčil ${sum} na suroviny. Vracet nemusíš.`,
    empty: 'Nejdřív nakup suroviny aspoň na jednu porci z menu.',
  },
  shift: {
    bonus: (n: number) => `+${n} %`, quick: 'rychlovka!', pass: 'výdej', cook: 'vařit', bin: 'koš', putDown: 'Položit na linku', what: 'Co uvaříme?',
    anyOrder: 'pořadí je jedno', inOrder: 'pozor na pořadí!', peek: 'Nakouknout', peekCost: 'bez bonusu',
    paused: 'Pauza', resume: 'Pokračovat', closingSoon: 'Za chvíli zavíráme. Co nevydáš, propadne',
    tierUp: (r: string, tier: string) => `${r}: odemčeno „${tier}“`, ruined: 'Čas vypršel, suroviny jsou pryč',
    buyHint: 'Chybí? Klikni a dokoupíš za trojnásobek',
  },
  street: {
    title: 'Ulice', burgers: 'Burgrárna', bistro: 'U Reného', sushi: 'Kolem dokola', papillote: 'Papillote', sale: 'Na prodej', house: 'Zavřený dům', here: 'tady jsi', go: 'Přejít sem', buy: 'Koupit',
    about: 'Kdysi se tu sedávalo dlouho do večera. S burgery tu ale nepochodíš.',
    burgerFacts: (shifts: number, known: number, all: number) => `${shiftCount(shifts)}, ${known} z ${all} receptů`,
    purse: (sum: string, shifts: number) => `v kase ${sum}, ${shiftCount(shifts)}`,
    buyTitle: 'Koupit dům na prodej?',
    buyText: (sum: string) => `Zaplatíš ${sum} mincí z kasy burgrárny a otevřeš večerní podnik U Reného. Jak to v něm chodí, zjistíš na místě. Má vlastní kasu a začíná se v něm od začátku. Do burgrárny se můžeš kdykoli vrátit.`,
    both: 'v obou kasách', sushiAbout: 'Sousedé tvrdí, že uvnitř po setmění něco tiše vrčí.',
    sushiBuyText: 'Otevřeš noční podnik Kolem dokola. Co tam vrčí, se dozvíš uvnitř. Má vlastní kasu a začíná se v něm od začátku. Do burgrárny i do bistra se můžeš kdykoli vrátit.',
    all: 've všech třech kasách', papilloteAbout: 'Největší dům v ulici. Jako by čekal právě na tebe.',
    papilloteBuyText: 'Otevřeš Papillote, poslední podnik v ulici. Jaký bude, záleží jen na tobě. Má vlastní kasu a začíná se v něm od začátku. Do ostatních podniků se můžeš kdykoli vrátit.',
    fromBurgers: 'Z kasy burgrárny', fromBistro: 'Z kasy bistra', fromSushi: 'Z kasy sushi baru', left: (sum: string) => `zbude ${sum}`, total: 'Dohromady',
  },
  bistro: {
    start: 'Otevřít bistro',
    how: [
      '<b>Klikni na jídlo</b> na lístku a zabal suroviny do papíru. Můžeš naklikat víc jídel za sebou.',
      'Balíček se peče sám. Až se nafoukne, <b>vyndej ho z trouby</b>, jinak vyschne.',
      '<b>Zazvoň na Reného</b> zvonkem nebo mezerníkem. Jen on nosí talíře.',
      '<b>Obsluž celý stůl naráz:</b> dva hosté přidají 20 %, tři 40 %. Dokud je lístek zlatý, dostaneš až 30 % navíc. Začni tím, co se peče nejdéle.',
      'Nestíháš? Klikni na talíř a René odnese stolu <b>aspoň část</b>. Hosty to uklidní, bonus ale propadne.',
    ],
    item: bistroItem, dish, upgrade: bistroUpgrade, refused: bistroRefused,
    day: (n: number) => `U Reného, ${n}. směna`, dishes: 'Jídla', stock: 'Zásoby', yours: 'Tvoje bistro',
    bake: (s: number) => `peče se ${s} s`, seconds: (s: number) => `${s} s`, dessert: 'dezert po hlavním jídle',
    learned: (d: string) => `${d}: hosté si to můžou objednat. Dokup suroviny.`,
    empty: 'Nejdřív nakup suroviny aspoň na jednu porci.',
    wrap: 'balit', oven: 'trouba', emptyOven: 'prázdná trouba', takeOut: 'vyndat!', dry: 'vyschlo', table: (n: number) => `Stůl ${n}`,
    missing: 'chybí', missingTitle: 'Tohle ti došlo', buyMissing: 'Dokoupit za', missingNote: 'Stojí to trojnásobek. Čas na balení zatím neběží.',
    driedOut: 'Balíček v troubě vyschl, zaplatí za něj míň', allAtOnce: 'všichni naráz!',
    ticket: {
      eating: 'dobrou chuť!', carried: 'René už nese', ready: 'vše hotové, zavolej Reného', takeOut: 'vyndej ho z trouby',
      dessert: 'dali by si dezert', wanted: 'klikni na jídlo a zabal ho', baking: 'peče se',
    },
    summary: { served: 'Vydaná jídla', gold: 'Stoly s bonusem', of: (n: number, all: number) => `${n} z ${all}`, dry: 'Vyschlá jídla', extra: 'z toho za stoly naráz' },
  },
  sushi: {
    how: [
      '<b>Hosté si berou z pásu</b>, na co mají zrovna chuť. Malý obrázek ukazuje, co budou chtít potom.',
      '<b>Vpravo vyber rolku.</b> Další si můžeš naplánovat, už když krájíš.',
      '<b>Třikrát řízni</b>, když je nůž nad červenou čárkou: klepni na prkénko nebo na tlačítko, případně zmáčkni mezerník.',
      'Z rolky jsou čtyři talířky. <b>Křivé se prodají levněji.</b>',
      '<b>Talířek s hodinami</b> jede poslední kolečko. Za propadlé talířky platíš postih.',
      'Kdo dostane všechno, přidá bonus, <b>větší za vyšší komínek</b>.',
      '<b>Došly suroviny?</b> Klepni na červenou kartu a dokoupíš je za trojnásobek.',
    ],
    start: 'Otevřít sushi bar', day: (n: number) => `Kolem dokola, ${n}. směna`, rolls: 'Druhy', stock: 'Zásoby', yours: 'Tvůj sushi bar',
    item: sushiItem, upgrade: sushiUpgrade,
    perPlate: (sum: string) => `talířek za ${sum}`,
    tier: { 1: 'Učeň', 2: 'Od oka', 3: 'Rychlá ruka', 4: 'Mistr' },
    tierInfo: {
      1: 'značky skoro pravidelně',
      2: 'značky jsou pokaždé jinde',
      3: 'nůž jezdí o 30 % rychleji',
      4: 'značky jinde, nůž o 50 % rychlejší',
    },
    toNext: (n: number) => `★ za ${n}× čistě`,
    pace: { cucumber: 'nůž se loudá', salmon: 'nůž jde klidně', avocado: 'nůž přidává', shrimp: 'nůž spěchá', tuna: 'nůž letí' },
    addRolls: (n: number, price: string) => `+${n} rolek za ${price}`,
    learned: (k: string) => `Nová rolka: ${k}. Dokup suroviny.`,
    empty: 'Nejdřív nakup suroviny aspoň na jednu rolku.',
    kind: { cucumber: 'Okurka', salmon: 'Losos', avocado: 'Avokádo', shrimp: 'Kreveta', tuna: 'Tuňák' },
    choose: 'Co nakrájíš teď?', cut: 'říznout', pick: 'vyber rolku', cutsLeft: (n: number) => n === 1 ? 'zbývá 1 řez' : `zbývají ${n} řezy`,
    stockFor: (n: number) => `zásoby na ${n} ${n === 1 ? 'rolku' : n > 1 && n < 5 ? 'rolky' : 'rolek'}`, buyFor: (sum: string) => `dokoupit za ${sum}`, noMoney: refused.noMoney,
    onBoard: 'na prkénku', planned: 'potom', later: 'potom', yum: 'mňam', precise: 'přesně!', crooked: 'křivě', full: 'Pás je plný, talířky čekají',
    summary: {
      plates: 'Snědené talířky', whole: 'Spokojení hosté', lost: 'Odešli dřív', crooked: 'Křivě nakrájené', spoiled: 'Propadlé talířky',
      bonus: 'z toho za komínky', waste: 'Postih za propadlé talířky',
    },
  },
  duo: {
    cooks: (name: string) => `vaří ${name}`, youCook: 'vaříš',
    doing: {
      idle: 'čeká', cooking: 'vaří', choosing: 'vybírá jídlo', table: 'jde vařit', plate: 'jde pro talíř',
      crate: 'jde nakoupit', pass: 'nese na výdej', bin: 'jde ke koši', counter: 'vrací talíř na linku',
    },
    pausedBy: (name: string) => `Hru zastavuje ${name}`, hidden: (name: string) => `${name} má hru skrytou`,
    waitFor: (name: string) => `Čeká se na: ${name}`, offline: 'Připojování…', replaced: 'Hraje se jinde',
    replacedText: 'Tuhle postavičku ovládá jiné okno.', lost: 'Směna počká, dokud se spojení neobnoví.', leave: 'Odejít',
    waitText: 'Restaurace se otevře, až budete připojení oba. Kdyby druhé zařízení o hru přišlo, pošli novou pozvánku.',
    offlineText: 'Hra ve dvou potřebuje internet.', inviteAgain: 'Pozvat znovu',
    ready: 'může otevřít', shopping: 'chystá se', lostShift: 'Směna se nedohrála, jste zpátky na přestávce před ní.',
    rescue: (sum: string) => `Soused vám půjčil ${sum} na suroviny. Vracet nemusíte.`,
    portions: 'porcí', newRecipe: 'nový recept', onMenu: 'na menu', offMenu: 'z menu pryč',
    share: (cooked: number, served: number) => `uvařeno ${cooked}, vydáno ${served}`,
  },
  pair: {
    solo: 'Hra pro jednoho', duo: 'Hra ve dvou', found: 'Založit společnou restauraci', join: 'Připojit se s kódem', names: (a: string, b: string) => `${a} a ${b}`,
    player: (n: number) => `Hráč ${n}`, fileName: 'papillote-ve-dvou',
    how: [
      'Každý hraje na svém zařízení, vaříte v <b>jedné kuchyni</b>.',
      'Dostaneš <b>kód a odkaz</b>. Pošli je druhému hráči.',
      'Kód je potřeba <b>jen poprvé</b>. Potom stačí, když restauraci otevřete oba.',
    ],
    codeTitle: 'Kód od druhého hráče', code: 'Kód', codeText: 'Čtyři písmena, která uvidí ten, kdo restauraci založí.',
    invite: 'Pozvat', connect: 'Připojit se',
    inviteTitle: 'Pozvánka do kuchyně', inviteText: 'Druhý hráč zadá tenhle kód, nebo otevře odkaz:', copy: 'Zkopírovat odkaz', copied: 'Zkopírováno',
    joinTitle: 'Hledá se kuchyně', joinText: 'Druhý hráč musí mít pozvánku pořád otevřenou.', waiting: 'Čeká se na druhého hráče…',
    full: 'Nemáš volné místo', fullText: 'Vejdou se sem tři společné restaurace. Nejdřív některou ulož do souboru a smaž.',
    fullSolo: 'V souboru je hra pro jednoho a ta už má všechny pozice obsazené.',
    taken: 'Tahle pozvánka už je obsazená', takenText: 'Zkontroluj kód, nebo si řekni o nový.',
    deleteTitle: (name: string) => `Smazat restauraci „${name}“?`, deleteText: 'Na druhém zařízení zůstane a druhý hráč tě do ní může znovu pozvat.',
    exists: 'Tahle restaurace už tu je', existsText: 'Pokud ji chceš nahradit souborem, nejdřív ji smaž.',
  },
  papillote: { shift: shiftTexts, dishes: dishesTexts, menu: menuTexts, break: breakTexts },
  summary: {
    title: 'Zavíráme!', served: 'Obsloužení hosté', lost: 'Odešli hladoví', ruined: 'Zkažená jídla', waste: 'Postih za nevydaná jídla',
    earned: 'Tržba', bonus: 'z toho za rychlost', emergency: 'Nouzové nákupy', total: 'Celkem', next: 'Na přestávku',
  },
}
