/** Texts of building the room in Papillote, part of `breakTexts.ts`. */
import type { ItemKind } from './types'

type Names = Record<ItemKind, string>
const EN: Names = {
  stove: 'stove', oven: 'oven', grill: 'grill', board: 'chopping board', pass: 'pass', table2: 'table for 2', table4: 'table for 4', table6: 'table for 6',
  flowers: 'flowers', lamp: 'lamp', picture: 'picture', carpet: 'carpet',
}
const the = (k: ItemKind) => `the ${EN[k]}`
export const en = {
  build: 'Build', title: 'Building', done: 'Done', undo: 'Take back the last change', free: 'free', goods: 'Goods', names: EN,
  /** On the shelf, where there is little space. */
  short: { ...EN, board: 'board' } as Names,
  start: 'Tap goods below, or something in the room to move or sell it.', mistake: 'The arrow at the bottom takes any mistake back.',
  yes: 'fits here', no: 'cannot be here', cancel: 'Put it back', close: 'Never mind',
  sell: (sum: string) => `Sell ${sum}`, full: 'New, so you get it all back.', faster: (sum: string) => `Upgrade ${sum}`,
  gain: (percent: number) => `cooks ${percent}% faster`, holds: (plates: number) => `holds ${plates} plates`, best: 'The best there is.',
  edge: 'Kitchen edge', edgeText: 'Move it with the arrows up on the wall.', edgeLeft: 'Move the kitchen edge left', edgeRight: 'Move the kitchen edge right',
  bigger: 'A bigger room', size: (cols: number, rows: number) => `${cols} × ${rows} squares`, extend: (sum: string) => `Extend ${sum}`, stars: (n: number) => `Needs ${n} stars.`,
  nowhere: 'There is no space for it anywhere. Move something, move the kitchen edge or extend the room.',
  square: (x: number, y: number) => `column ${x}, row ${y}`, wall: (x: number) => `wall, column ${x}`,
  boxes: 'Yours to place', boxesText: 'They came with the house, for free.', ready: 'Everything is ready, you can open.', missing: 'Before you open:', fix: 'Fix it',
  need: { station: 'something to cook on', pass: 'a pass', table: 'a table', menu: 'dishes on the menu' },
  did: {
    placed: (k: ItemKind) => `Placed: ${EN[k]}.`, bought: (k: ItemKind) => `Bought: ${EN[k]}.`, sold: (k: ItemKind, sum: string) => `Sold: ${EN[k]} for ${sum}.`,
    upgraded: (k: ItemKind) => `Upgraded: ${EN[k]}.`, extended: 'The room is bigger. The door moved with the wall.', undone: 'Taken back.',
  },
  why: {
    outside: 'It cannot stand there.', kitchen: 'Stations belong in the kitchen, on the tiles.', edge: 'The pass belongs on the kitchen edge, on the green strip.', dining: 'This belongs in the dining room, on the wooden floor.',
    wall: 'Pictures hang on the wall of the dining room.', door: 'The doorway must stay clear.', unreachable: 'Nobody could get to it there.', narrow: 'There is not enough space here.',
    taken: (k: ItemKind) => `${the(k)[0].toUpperCase()}${the(k).slice(1)} ${k === 'flowers' ? 'are' : 'is'} in the way.`,
    row: 'There must be a free row above every table, so that you can see the orders.',
    blocks: (k: ItemKind) => `That would close the way to ${the(k)}.`,
    way: (k: ItemKind) => `The kitchen edge cannot move, ${the(k)} ${k === 'flowers' ? 'are' : 'is'} in the way.`,
    edgeLimit: 'The kitchen edge cannot go any further.', biggest: 'The room cannot get any bigger.', fastest: 'There is nothing better.', gone: 'There is nothing to take back.',
    coins: (sum: string) => `You are ${sum} short.`, locked: (stars: number) => `You need ${stars} stars of reputation for that.`,
    last: { station: 'You can’t sell the last station, there would be nothing to cook on. You can move it.', pass: 'You can’t sell the last pass, plates would have nowhere to go. You can move it.', table: 'You can’t sell the last table, guests would have nowhere to sit. You can move it.' },
  },
}
const CS: Names = {
  stove: 'sporák', oven: 'trouba', grill: 'gril', board: 'prkénko', pass: 'výdej', table2: 'stůl pro 2', table4: 'stůl pro 4', table6: 'stůl pro 6',
  flowers: 'květiny', lamp: 'lampa', picture: 'obraz', carpet: 'koberec',
}
const hvezd = (n: number) => `${n} ${n === 1 ? 'hvězdu' : n < 5 ? 'hvězdy' : 'hvězd'}`
export const cs: typeof en = {
  build: 'Stavět', title: 'Stavba', done: 'Hotovo', undo: 'Vzít zpět poslední změnu', free: 'zdarma', goods: 'Zboží', names: CS,
  short: CS,
  start: 'Klepni na zboží dole, nebo na věc v místnosti, když ji chceš přesunout nebo prodat.', mistake: 'Každý omyl vrátí šipka dole.',
  yes: 'sem se vejde', no: 'sem nemůže', cancel: 'Zrušit výběr', close: 'Zrušit výběr',
  sell: sum => `Prodat ${sum}`, full: 'Je to nové, vrátí se všechno.', faster: sum => `Vylepšit ${sum}`,
  gain: percent => `vaří o ${percent} % rychleji`, holds: plates => `vejdou se ${plates} talíře`, best: 'Lepší už není.',
  edge: 'Hranice kuchyně', edgeText: 'Posuneš ji šipkami nahoře na zdi.', edgeLeft: 'Posunout hranici kuchyně doleva', edgeRight: 'Posunout hranici kuchyně doprava',
  bigger: 'Větší místnost', size: (cols, rows) => `${cols} × ${rows} políček`, extend: sum => `Zvětšit ${sum}`, stars: n => `Chce to ${hvezd(n)}.`,
  nowhere: 'Teď se nikam nevejde. Něco přesuň, posuň hranici kuchyně nebo zvětši místnost.',
  square: (x, y) => `sloupec ${x}, řada ${y}`, wall: x => `zeď, sloupec ${x}`,
  boxes: 'K rozmístění', boxesText: 'Patří k domu, jsou zdarma.', ready: 'Všechno je připravené, můžeš otevřít.', missing: 'Než otevřeš, chybí:', fix: 'Napravit',
  need: { station: 'na čem vařit', pass: 'výdej', table: 'stůl', menu: 'jídla na menu' },
  did: {
    placed: k => `Umístěno: ${CS[k]}.`, bought: k => `Koupeno: ${CS[k]}.`, sold: (k, sum) => `Prodáno: ${CS[k]} za ${sum}.`,
    upgraded: k => `Vylepšeno: ${CS[k]}.`, extended: 'Místnost je větší. Dveře se posunuly i se zdí.', undone: 'Vráceno zpátky.',
  },
  why: {
    outside: 'Tam to stát nemůže.', kitchen: 'Vybavení patří do kuchyně, na dlaždice.', edge: 'Výdej patří na hranici kuchyně, na zelený pruh.', dining: 'Tohle patří do sálu, na dřevěnou podlahu.',
    wall: 'Obrazy se věší na zeď v sále.', door: 'Dveře musí zůstat volné.', unreachable: 'Tady by se k tomu nikdo nedostal.', narrow: 'Tady na to není dost místa.',
    taken: k => `V cestě ${k === 'flowers' ? 'jsou' : 'je'} ${CS[k]}.`,
    row: 'Nad každým stolem musí zůstat volná řada, aby byly vidět objednávky.',
    blocks: k => `Zavřela by se cesta tam, kde ${k === 'flowers' ? 'jsou' : 'je'} ${CS[k]}.`,
    way: k => `Hranici posunout nejde, v cestě ${k === 'flowers' ? 'jsou' : 'je'} ${CS[k]}.`,
    edgeLimit: 'Dál už hranice kuchyně nejde.', biggest: 'Větší už místnost nebude.', fastest: 'Lepší už není.', gone: 'Není co vracet.',
    coins: sum => `Chybí ti ještě ${sum}.`, locked: stars => `Na to potřebuješ pověst aspoň na ${hvezd(stars)}.`,
    last: { station: 'Poslední vybavení prodat nejde, nebylo by na čem vařit. Přesunout ho můžeš.', pass: 'Poslední výdej prodat nejde, talíře by nebylo kam dát. Přesunout ho můžeš.', table: 'Poslední stůl prodat nejde, hosté by si neměli kam sednout. Přesunout ho můžeš.' },
  },
}
