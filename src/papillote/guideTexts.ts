/** What the guide says during the first minutes in Papillote, part of `breakTexts.ts`. Czech here must not presume the gender of the player. */
import type { ItemKind, MainId, MethodId, StationKind } from './types'

type Placed = 'stove' | 'board' | 'pass' | 'table2'
export const en = {
  label: 'Guide', skip: 'Skip', got: 'Got it', off: 'No more tips',
  /** Below the room. `more` = some of the things already stand there. */
  strip: {
    build: (more: boolean): string => more ? 'Not everything from the house is in place yet. Tap <b>Build</b> and put the rest where you like it.' : 'Welcome! The room is still empty. Tap <b>Build</b> and set out what came with the house.',
    first: 'Now your first dish. In the <b>Cookbook</b> you choose what it is made of and how it is cooked.',
    second: 'Guests like a choice. Go back to the <b>Cookbook</b> and add one more dish.',
    menu: 'Have a look at the <b>Menu</b>. It shows who comes next and what they fancy.',
    open: 'Everything is ready. <b>Open Papillote</b>, and we will show you the rest as you go.',
    place: 'Something is still missing before you can open. Tap <b>Build</b> and add it.',
    offer: 'There is nothing to serve yet. Open the <b>Menu</b> and tap a dish to put it on.',
    cook: (how: string) => `Your dishes need a station you don’t have. In the <b>Cookbook</b>, make something ${how}.`,
    again: (kind: StationKind) => `Your first earnings! A <b>second ${kind === 'board' ? 'chopping board' : 'stove'}</b> helps most now, so that two dishes cook at once. Tap <b>Build</b>.`,
    taste: 'You can afford a <b>tasting</b> now. In the <b>Cookbook</b> you find out how well a dish goes together. Better ones earn more.',
  },
  /** In the panel while building: what to take from the shelf, and where to put it. */
  pick: {
    stove: 'Start with the <b>stove</b>. Tap it below.', board: 'Now the <b>chopping board</b>, for cold dishes.',
    pass: 'Cooks put plates on the <b>pass</b> and René takes them from there.', table2: 'And <b>tables</b> for your guests.',
  } as Record<Placed, string>,
  drop: {
    stove: 'Tap a green square in the kitchen.', board: 'Tap a green square in the kitchen.', pass: 'Tap the green strip, best in the middle.', table2: 'Tap a green square. Close to the pass means less walking.',
  } as Partial<Record<ItemKind, string>>,
  another: (kind: StationKind) => `Tap the <b>${kind === 'board' ? 'chopping board' : 'stove'}</b> below and put it in the kitchen.`,
  built: 'Lovely! Moving things is free at any time. Tap <b>Done</b>.',
  /** At the top of the windows. */
  window: {
    first: 'Choose one thing in every row. When you like the dish, <b>save it</b>.',
    second: (main: MainId, method: MethodId) => `Now try <b>${main === 'chicken' ? 'chicken' : 'courgette'} ${method === 'pan' ? 'in a pan' : 'cold'}</b>. ${main === 'chicken' ? 'Meat lovers' : 'Vegetarians'} will like it${method === 'pan' ? '' : ' and the stove stays free'}.`,
    away: (how: string) => `There is no station for this yet. Try it <b>${how}</b>.`,
    composed: 'Two dishes are enough to start with. Close the window.',
    taste: 'Tap <b>Taste</b>. More hearts mean guests pay more.',
    menu: 'On the left are your next guests. Those who find their favourite pay more and wait longer.',
    offer: 'Tap a dish below to put it on the menu.', empty: 'First you need a dish. Tap <b>Create a new one</b>.',
  },
  method: { pan: 'in a pan', baked: 'in the oven', grilled: 'on the grill', cold: 'cold' } as Record<MethodId, string>, or: ' or ',
  /** During the first shift. */
  tip: {
    order: 'Your first guests! Tap the <b>notepad</b> and you go to take their order.',
    cook: 'Gold marks work nobody has taken. <b>Tap the dish</b> and you cook it. Vendy sees to the others.',
    carry: 'A dish is ready. Tap the <b>pass</b> and you bring it to the table.',
    clear: 'They have paid and left. <b>Tap the table</b> to clear it for new guests.',
    rush: 'Here comes a <b>rush</b>! The staff can’t manage it alone. Help wherever you see gold, and tap several jobs ahead.',
    calm: 'These guests are losing patience. Tap the <b>heart</b> to calm them. Only you can do that.',
  },
}
const MAIN: Partial<Record<MainId, string>> = { chicken: 'kuře', zucchini: 'cuketu' }
export const cs: typeof en = {
  label: 'Rádce', skip: 'Přeskočit', got: 'Rozumím', off: 'Dál bez rad',
  strip: {
    build: more => more ? 'Ještě nejsou rozmístěné všechny věci z domu. Klepni na <b>Stavět</b> a dej je, kam se ti líbí.' : 'Vítej! Místnost je zatím prázdná. Klepni na <b>Stavět</b> a rozmísti věci, které patří k domu.',
    first: 'Teď první jídlo. V <b>Kuchařce</b> vybereš, z čeho bude a jak se připraví.',
    second: 'Hosté si rádi vybírají. Vrať se do <b>Kuchařky</b> a přidej ještě jedno jídlo.',
    menu: 'Nahlédni do <b>Menu</b>. Uvidíš, kdo příště přijde a na co má chuť.',
    open: 'Všechno je připravené. Klepni na <b>Otevřít Papillote</b>, zbytek ti ukážeme za provozu.',
    place: 'Než otevřeš, ještě něco chybí. Klepni na <b>Stavět</b> a doplň to.',
    offer: 'Zatím není co podávat. Otevři <b>Menu</b> a klepnutím na něj dej nějaké jídlo.',
    cook: how => `Na tvoje jídla chybí vybavení. Vymysli v <b>Kuchařce</b> něco ${how}.`,
    again: kind => `První výdělek! Teď nejvíc pomůže <b>${kind === 'board' ? 'druhé prkénko' : 'druhý sporák'}</b>, ať se připravují dvě jídla naráz. Klepni na <b>Stavět</b>.`,
    taste: 'Teď už máš i na <b>ochutnávku</b>. V <b>Kuchařce</b> zjistíš, jak jídlo ladí. Povedená vydělají víc.',
  },
  pick: {
    stove: 'Začni <b>sporákem</b>. Klepni na něj dole.', board: 'Teď <b>prkénko</b> na studená jídla.',
    pass: 'Na <b>výdej</b> dávají kuchaři talíře a René je odtud roznáší.', table2: 'A ještě <b>stoly</b> pro hosty.',
  },
  drop: {
    stove: 'Klepni na zelené políčko v kuchyni.', board: 'Klepni na zelené políčko v kuchyni.', pass: 'Klepni na zelený pruh, nejlíp doprostřed.', table2: 'Klepni na zelené políčko. Blízko výdeje se míň nachodí.',
  },
  another: kind => `Klepni dole na <b>${kind === 'board' ? 'prkénko' : 'sporák'}</b> a dej ho do kuchyně.`,
  built: 'Krása! Přesouvat můžeš kdykoli zdarma. Klepni na <b>Hotovo</b>.',
  window: {
    first: 'V každé řadě vyber jednu věc. Až se ti jídlo bude líbit, <b>ulož ho</b>.',
    second: (main, method) => `Teď zkus <b>${MAIN[main]} ${method === 'pan' ? 'na pánvi' : 'za studena'}</b>. Potěší ${main === 'chicken' ? 'masožrouty' : 'vegetariány'}${method === 'pan' ? '' : ' a sporák zůstane volný'}.`,
    away: how => `Na tohle zatím není vybavení. Zkus to <b>${how}</b>.`,
    composed: 'Dvě jídla pro začátek stačí. Zavři okno.',
    taste: 'Klepni na <b>Ochutnat</b>. Čím víc srdíček, tím víc host zaplatí.',
    menu: 'Vlevo jsou příští hosté. Kdo najde na menu svoje, zaplatí víc a déle počká.',
    offer: 'Klepni dole na jídlo a dáš ho na menu.', empty: 'Nejdřív je potřeba jídlo. Klepni na <b>Vymyslet nové</b>.',
  },
  method: { pan: 'na pánvi', baked: 'v troubě', grilled: 'na grilu', cold: 'za studena' }, or: ' nebo ',
  tip: {
    order: 'První hosté! Klepni na <b>bloček</b> a postavička půjde zapsat objednávku.',
    cook: 'Zlatá je práce, kterou zatím nikdo nemá. <b>Klepni na jídlo</b> a uvaříš ho. O další se postará Vendy.',
    carry: 'Jídlo je hotové. Klepni na <b>výdej</b> a odneseš ho ke stolu.',
    clear: 'Hosté zaplatili a odešli. <b>Klepni na stůl</b> a uklidíš ho pro další.',
    rush: 'Začíná <b>nával</b>! Personál to sám nezvládne. Pomáhej tam, kde vidíš zlatou, a klidně naklepej víc prací dopředu.',
    calm: 'Těmhle hostům dochází trpělivost. Klepni na <b>srdce</b> a uklidníš je. To umíš jen ty.',
  },
}
