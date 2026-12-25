/** English is the source of truth: every other language must have exactly these texts. */
import type { BistroItem, BistroUpgradeId, DishId } from '../bistro/content'
import type { Refusal as BistroRefusal } from '../bistro/shift'
import type { ItemId, RecipeId, RecordId, StockId, UpgradeId } from '../game/content'
import type { Refusal } from '../game/shift'
import { en as breakTexts } from '../papillote/breakTexts'
import { en as dishesTexts } from '../papillote/dishesTexts'
import { en as menuTexts } from '../papillote/menuTexts'
import { en as shiftTexts } from '../papillote/shiftTexts'
import type { Kind, SushiStockId, SushiUpgradeId } from '../sushi/content'

const item: Record<ItemId, string> = {
  bunBottom: 'bottom bun', bunTop: 'top bun', patty: 'patty', lettuce: 'lettuce', cheese: 'cheese',
  tomato: 'tomato', fish: 'fish', onion: 'onion', sauce: 'tartare sauce', potato: 'potato', oil: 'oil', salt: 'salt',
  mushroom: 'mushroom', carrot: 'carrot', egg: 'egg', garlic: 'garlic', cabbage: 'cabbage', apple: 'apple',
  butter: 'butter', vinegar: 'vinegar', sugar: 'sugar',
  flour: 'flour', milk: 'milk', strawberry: 'strawberry', iceCream: 'ice cream', bacon: 'bacon', raspberry: 'raspberry', ham: 'ham',
}
const stock: Record<StockId, string> = { ...item, bun: 'bun' }
const recipe: Record<RecipeId, string> = {
  burger: 'Burger', fries: 'Fries', cheeseburger: 'Cheeseburger', fishburger: 'Fish Burger',
  onionRings: 'Onion Rings', milkshake: 'Strawberry Shake', mushroomburger: 'Mushroom Burger', farmburger: 'Farm Burger',
}
const upgrade: Record<UpgradeId, [name: string, effect: string]> = {
  boots: ['Quick Boots', 'you walk 20% faster'],
  clock: ['Steady Hand', '15% more time to cook'],
  stools: ['Comfy Chairs', 'guests wait 15% longer'],
  tray: ['Tray', 'carry two plates'],
  seat: ['Fourth Seat', 'one more guest at a time'],
}
const record: Record<RecordId, [name: string, effect: string]> = {
  tiptoe: ['On Tiptoe', 'a playful polka that hops higher near the end'],
  swing: ['Kitchen Swing', 'café swing with a walking double bass'],
  bossa: ['Paper Bossa', 'soft and swaying, the calmest of all'],
  valse: ['Parchment Waltz', 'a whirling French waltz with an accordion'],
  manouche: ['Swing for René', 'Parisian swing with brisk guitars and a clarinet'],
  tango: ['Candlelight Tango', 'slow and dramatic, for late evenings'],
  festival: ['Festival Next Door', 'a summer festival with a flute and taiko drums'],
  sticks: ['Runaway Chopsticks', 'a koto on the run with a shamisen at its heels'],
  train: ['Last Train from Shibuya', 'Tokyo at night, all neon and funky bass'],
  round: ['Pass It On', 'a tune on the move, each instrument chasing the last'],
  secret: ['Secret Ingredient', 'a sly spy tune with snapping fingers'],
  lanterns: ['Table for Five', 'quiet late-night jazz in five, with a vibraphone'],
}
const refused: Record<Refusal, string> = {
  counterFull: 'The counter is full', handsFull: 'Your hands are full', emptyHands: 'You’re not carrying anything',
  notOrdered: 'Nobody has ordered this now, put it on the counter', noMoney: 'Not enough coins for that', missing: 'Missing',
}

const bistroItem: Record<BistroItem, string> = {
  ...item, salmon: 'salmon', lemon: 'lemon', dill: 'dill', chicken: 'chicken', zucchini: 'courgette', pear: 'pear', honey: 'honey',
}
const dish: Record<DishId, string> = { salmon: 'Salmon', vegetables: 'Vegetables', chicken: 'Chicken', pear: 'Honey Pear' }
const bistroUpgrade: Record<BistroUpgradeId, [name: string, effect: string]> = {
  pass: ['Longer Pass', 'holds one more plate'],
  oven: ['Bigger Oven', 'bakes one more parcel'],
  tray: ['Tray for René', 'carries 3 plates, trios come too'],
  table: ['Third Table', 'more guests at a time'],
}
const bistroRefused: Record<BistroRefusal, string> = {
  passFull: 'The pass is full, ring for René', notDone: 'Still baking', nothingReady: 'René has nothing to take', nothingWanted: 'Nothing to wrap right now', noMoney: refused.noMoney,
}
const sushiItem: Record<SushiStockId, string> = { rice: 'rice', nori: 'seaweed', cucumber: 'cucumber', salmon: 'salmon', avocado: 'avocado', shrimp: 'shrimp', tuna: 'tuna' }
const sushiUpgrade: Record<SushiUpgradeId, [name: string, effect: string]> = {
  cat: ['Lucky Cat', 'bigger bonus for a stack'],
  stools: ['Another Stool', 'one more guest at a time'],
  covers: ['Covers', 'fresh for one more lap'],
  knife: ['Sharper Knife', 'forgives a less precise cut'],
}

/** The number never ends a line without its word. */
const shiftCount = (n: number) => `${n}\u00a0${n === 1 ? 'shift' : 'shifts'}`

export const en = {
  thousands: ',',
  item, stock, recipe, upgrade, record, refused,
  audio: {
    music: { on: 'Music is on', off: 'Music is off' },
    effects: { on: 'Sounds are on', off: 'Sounds are off' },
  },
  dialog: { cancel: 'Back', ok: 'Got it' },
  settings: { title: 'Settings', language: 'Language', music: 'Music', effects: 'Sounds', done: 'Done', version: 'Version' },
  gramophone: {
    title: 'Gramophone', mix: 'A different record each shift', mixLocked: 'Two records needed to alternate', chosen: 'now playing', choose: 'Play',
    sample: 'Sample', stopSample: 'Stop', buy: 'Buy', close: 'Close',
  },
  shop: { title: 'Shop' },
  wardrobe: {
    title: 'Hats and looks', about: 'Buy a hat once and wear it in all your venues.',
    hat: { dotted: 'Dotted scarf', baseball: 'Baseball cap', cap: 'Low cap', beret: 'Beret', pillbox: 'Bellhop cap', toque: 'Tall hat', parcel: 'Paper parcel', stars: 'Five-star hat', cover: 'Silver cloche' }, wear: 'Wear', worn: 'wearing',
  },
  cooks: {
    title: 'Cooks', names: ['Vendy', 'Sasha'], hire: 'Hire',
    about: 'They cook on their own when someone orders their dish. You carry the plate.',
    rules: ['Each cook brings in <b>more guests</b>.', 'They cook slower than you and <b>for the basic price</b>.', 'They use <b>ingredients from your stock</b>.'],
    price: 'You pay only once.', dayOff: 'Day off', resting: 'has a day off', cooking: (dish: string) => `cooks: ${dish}`, later: (name: string) => `Hire ${name} first`,
    busy: (name: string) => `${name} cooks this`, share: 'Made by cooks',
  },
  tier: { 1: 'Apprentice', 2: 'By the Book', 3: 'By Heart', 4: 'Master' },
  tierInfo: {
    1: 'with the recipe, in any order',
    2: 'with the recipe, but in the right order',
    3: 'no recipe, any order, things keep swapping',
    4: 'no recipe, right order, a swap after every pick',
  },
  title: {
    tagline: 'the restaurant that can’t keep up',
    how: [
      '<b>Click an order slip.</b> You walk to a table and the cookbook opens.',
      '<b>Pick the ingredients</b> from the recipe before time runs out.',
      '<b>Click the finished plate</b> and then <b>the pass</b>. Clicks queue up.',
      '<b>While the slip is golden</b>, the dish pays up to 30% more. The bonus fades with time.',
      'After a shift, buy ingredients, recipes and upgrades.',
    ],
    howTitle: 'How to play', gotIt: 'Got it', newGame: 'New game', play: 'Play', start: 'Start cooking',
    slot: (n: number) => `Slot ${n}`, edit: 'Edit', export: 'Save to file', delete: 'Delete',
    fromFile: 'load from a file', badFile: 'There is no saved game in this file', badFileText: 'Choose a file made with the Save to file button.',
    newer: 'Saved by a newer version of the game', newerText: 'This page is still an older one. Reload it and the game will open. Nothing is lost.',
    deleteTitle: (name: string) => `Delete the game “${name}”?`, deleteText: 'You will lose all coins, recipes, upgrades and records. This can’t be undone.',
    who: 'Who will be cooking?', name: 'Name', skin: 'Skin', hair: 'Hair', cut: 'Style', scarf: 'Scarf', shirt: 'Shirt',
    cuts: ['short', 'long', 'buns'], cancel: 'Back', done: 'Done',
  },
  break: {
    title: 'Break', slots: 'Saved games', open: 'Open the burger bar', menu: 'Menu', others: 'More recipes', stock: 'Stock for the menu', upgrades: 'Upgrades', yours: 'Your burger bar',
    addToMenu: 'Add to menu', takeOff: 'Remove', freeSlot: 'Add a recipe',
    menuFull: (n: number) => `The menu fits ${n} recipes. Remove one first.`, lastOne: 'At least one recipe must stay on the menu.',
    learned: (r: string) => `New on the menu: ${r}. Stock up on ingredients.`,
    learnedFull: (r: string) => `${r}: learned. The menu is full, remove something first.`,
    portions: (n: number) => `stock for ${n}×`,
    addPortions: (n: number, price: string) => `+${n} portions for ${price}`, learn: 'Learn',
    maxed: 'done', day: (n: number) => `Burger bar, shift ${n}`, shift: (n: number) => `Shift ${n}`,
    toNext: (n: number) => `★ in ${n}×`,
    rescue: (sum: string) => `A neighbour gave you ${sum} for ingredients. No need to pay it back.`,
    empty: 'First buy ingredients for at least one dish on the menu.',
  },
  shift: {
    bonus: (n: number) => `+${n}%`, quick: 'quick!', pass: 'pass', cook: 'cook', bin: 'bin', putDown: 'Put it on the counter', what: 'What shall we cook?',
    anyOrder: 'in any order', inOrder: 'mind the order!', peek: 'Peek', peekCost: 'no bonus',
    paused: 'Paused', resume: 'Resume', closingSoon: 'Closing soon. Whatever is not served will be fined',
    tierUp: (r: string, tier: string) => `${r}: “${tier}” unlocked`, ruined: 'Time ran out, the ingredients are gone',
    buyHint: 'Missing? Click to buy at triple price',
  },
  street: {
    title: 'Street', burgers: 'Burger bar', bistro: 'Chez René', sushi: 'Round & Round', papillote: 'Papillote', sale: 'For sale', house: 'Empty house', here: 'you are here', go: 'Go here', buy: 'Buy',
    about: 'People used to stay here late into the evening. Burgers won’t get you far, though.',
    burgerFacts: (shifts: number, known: number, all: number) => `${shiftCount(shifts)}, ${known} of ${all} recipes`,
    purse: (sum: string, shifts: number) => `${sum} in the purse, ${shiftCount(shifts)}`,
    buyTitle: 'Buy the house for sale?',
    buyText: (sum: string) => `You pay ${sum} coins from the burger bar’s purse and open an evening place, Chez René. How things work there, you will find out inside. It has its own purse and starts from scratch. You can return to the burger bar at any time.`,
    both: 'in both purses', sushiAbout: 'The neighbours swear that something hums inside after dark.',
    sushiBuyText: 'You open a night-time place, Round & Round. What it is that hums, you will find out inside. It has its own purse and starts from scratch. You can return to the burger bar and the bistro at any time.',
    all: 'in all three purses', papilloteAbout: 'The biggest house on the street. As if it were waiting for you.',
    papilloteBuyText: 'You open Papillote, the last venue on the street. What it will be like is entirely up to you. It has its own purse and starts from scratch. You can return to the other venues at any time.',
    fromBurgers: 'Burger bar’s purse', fromBistro: 'Bistro’s purse', fromSushi: 'Sushi bar’s purse', left: (sum: string) => `${sum} left`, total: 'Together',
  },
  bistro: {
    start: 'Open the bistro',
    how: [
      '<b>Click a dish</b> on a slip and wrap the ingredients in paper. You can click several dishes in a row.',
      'The parcel bakes on its own. When it puffs up, <b>take it out of the oven</b> before it dries out.',
      '<b>Ring for René</b> with the bell or the space bar. Only he carries plates.',
      '<b>Serve the whole table at once:</b> two guests add 20%, three add 40%. A golden slip adds up to 30% more. Start with whatever bakes longest.',
      'Falling behind? Click a plate and René takes the table <b>at least a part</b>. It calms the guests, but the bonus is lost.',
    ],
    item: bistroItem, dish, upgrade: bistroUpgrade, refused: bistroRefused,
    day: (n: number) => `Chez René, shift ${n}`, dishes: 'Dishes', stock: 'Stock', yours: 'Your bistro',
    bake: (s: number) => `bakes for ${s} s`, seconds: (s: number) => `${s} s`, dessert: 'a dessert after the main',
    learned: (d: string) => `${d}: guests can order it now. Stock up on ingredients.`,
    empty: 'First buy ingredients for at least one dish.',
    wrap: 'wrap', oven: 'oven', emptyOven: 'empty oven', takeOut: 'take out!', dry: 'dry', table: (n: number) => `Table ${n}`,
    missing: 'missing', missingTitle: 'You ran out of these', buyMissing: 'Buy for', missingNote: 'It costs triple. The clock for wrapping waits.',
    driedOut: 'A parcel dried out in the oven and will earn less', allAtOnce: 'all at once!',
    ticket: {
      eating: 'enjoy your meal!', carried: 'René is on his way', ready: 'all ready, ring for René', takeOut: 'take it out of the oven',
      dessert: 'they’d like a dessert', wanted: 'click a dish to wrap it', baking: 'baking',
    },
    summary: { served: 'Dishes served', gold: 'Tables with a bonus', of: (n: number, all: number) => `${n} of ${all}`, dry: 'Dried-out dishes', extra: 'whole-table bonuses in that' },
  },
  sushi: {
    how: [
      '<b>Guests take from the belt</b> whatever they crave right now. The small picture shows what they will want next.',
      '<b>Choose a roll on the right.</b> You can plan the next one while you are still cutting.',
      '<b>Cut three times</b>, when the knife is above a red line: tap the board or the button, or press the space bar.',
      'A roll makes four plates. <b>Crooked ones sell for less.</b>',
      '<b>A plate with a clock</b> is on its last lap. You pay a fine for wasted plates.',
      'Guests who get everything add a bonus, <b>bigger for a taller stack</b>.',
      '<b>Out of ingredients?</b> Tap the red card to buy them at triple price.',
    ],
    start: 'Open the sushi bar', day: (n: number) => `Round & Round, shift ${n}`, rolls: 'Rolls', stock: 'Stock', yours: 'Your sushi bar',
    item: sushiItem, upgrade: sushiUpgrade,
    perPlate: (sum: string) => `${sum} a plate`,
    tier: { 1: 'Apprentice', 2: 'By Eye', 3: 'Quick Hand', 4: 'Master' },
    tierInfo: {
      1: 'marks are almost evenly spaced',
      2: 'marks are somewhere else each time',
      3: 'the knife is 30% faster',
      4: 'uneven marks, the knife is 50% faster',
    },
    toNext: (n: number) => `★ in ${n} precise`,
    pace: { cucumber: 'the knife strolls', salmon: 'the knife walks', avocado: 'the knife jogs', shrimp: 'the knife runs', tuna: 'the knife flies' } satisfies Record<Kind, string>,
    addRolls: (n: number, price: string) => `+${n} rolls for ${price}`,
    learned: (k: string) => `New roll: ${k}. Stock up on ingredients.`,
    empty: 'First buy ingredients for at least one roll.',
    kind: { cucumber: 'Cucumber', salmon: 'Salmon', avocado: 'Avocado', shrimp: 'Shrimp', tuna: 'Tuna' } satisfies Record<Kind, string>,
    choose: 'What will you cut?', cut: 'cut', pick: 'choose a roll', cutsLeft: (n: number) => `${n} ${n === 1 ? 'cut' : 'cuts'} left`,
    stockFor: (n: number) => `stock for ${n} ${n === 1 ? 'roll' : 'rolls'}`, buyFor: (sum: string) => `buy for ${sum}`, noMoney: refused.noMoney,
    onBoard: 'on the board', planned: 'next', later: 'next', yum: 'yum', precise: 'precise!', crooked: 'crooked', full: 'The belt is full, plates are waiting',
    summary: {
      plates: 'Plates eaten', whole: 'Happy guests', lost: 'Left early', crooked: 'Crooked plates', spoiled: 'Wasted plates',
      bonus: 'stack bonuses in that', waste: 'Fine for wasted plates',
    },
  },
  duo: {
    cooks: (name: string) => `${name} cooks`, youCook: 'you cook',
    doing: {
      idle: 'waiting', cooking: 'cooking', choosing: 'choosing a dish', table: 'going to cook', plate: 'fetching a plate',
      crate: 'going to buy', pass: 'taking it to the pass', bin: 'going to the bin', counter: 'putting a plate back',
    },
    pausedBy: (name: string) => `${name} paused the game`, hidden: (name: string) => `${name} has the game hidden`,
    waitFor: (name: string) => `Waiting for ${name}`, offline: 'Connecting…', replaced: 'Playing elsewhere',
    replacedText: 'Another window controls this character.', lost: 'The shift will wait until the connection is back.', leave: 'Leave',
    waitText: 'The restaurant opens once you are both connected. If the other device has lost the game, send a new invitation.',
    offlineText: 'The two-player game needs the internet.', inviteAgain: 'Invite again',
    ready: 'ready to open', shopping: 'getting ready', lostShift: 'The shift was cut short, you are back at the break before it.',
    rescue: (sum: string) => `A neighbour gave you both ${sum} for ingredients. No need to pay it back.`,
    portions: 'portions', newRecipe: 'new recipe:', onMenu: 'on the menu:', offMenu: 'off the menu:',
    share: (cooked: number, served: number) => `cooked ${cooked}, served ${served}`,
  },
  pair: {
    solo: 'One player', duo: 'Two players', found: 'Start a shared restaurant', join: 'Join with a code', names: (a: string, b: string) => `${a} and ${b}`,
    player: (n: number) => `Player ${n}`, fileName: 'papillote-two-players',
    how: [
      'You each play on your own device and cook in <b>one kitchen</b>.',
      'You get <b>a code and a link</b>. Send them to the other player.',
      'The code is needed <b>only the first time</b>. After that, you both just open the restaurant.',
    ],
    codeTitle: 'Code from the other player', code: 'Code', codeText: 'Four letters shown to the player who starts the restaurant.',
    invite: 'Invite', connect: 'Join',
    inviteTitle: 'Kitchen invitation', inviteText: 'The other player enters this code or opens the link:', copy: 'Copy the link', copied: 'Copied',
    joinTitle: 'Looking for the kitchen', joinText: 'The other player must keep the invitation open.', waiting: 'Waiting for the other player…',
    full: 'You have no free slot', fullText: 'There is room for three shared restaurants. Save one to a file and delete it first.',
    fullSolo: 'The file holds a one-player game and all of those slots are taken.',
    taken: 'This invitation is already taken', takenText: 'Check the code or ask for a new one.',
    deleteTitle: (name: string) => `Delete the restaurant “${name}”?`, deleteText: 'It stays on the other device, and the other player can invite you back.',
    exists: 'This restaurant is already here', existsText: 'To replace it with the file, delete it first.',
  },
  papillote: { shift: shiftTexts, dishes: dishesTexts, menu: menuTexts, break: breakTexts },
  summary: {
    title: 'Closing time!', served: 'Guests served', lost: 'Left hungry', ruined: 'Ruined dishes', waste: 'Fine for unserved dishes',
    earned: 'Takings', bonus: 'quick bonuses in that', emergency: 'Emergency purchases', total: 'Total', next: 'Take a break',
  },
}

export type Dictionary = typeof en
