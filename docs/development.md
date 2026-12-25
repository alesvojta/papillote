# Development

`npm run dev` serves the game at http://localhost:5173 and also prints an address for a tablet on the same network. Every push to `main` publishes the game to GitHub Pages.

## Versions

The version is in `package.json` and the settings show it. A new venue raises the first number, a new feature the second, fixes and tuning the third. Raise it with `npm version <number> --no-git-tag-version` before publishing, and tag the published commit `v<number>`.

## Structure

- `src/game`: the rules, without any drawing. Prices, recipes and pace are in `content.ts`, the movement of the player character in `movement.ts`.
- `src/bistro`: the second venue, the bistro U Reného, with its own rules, content, saved data and screens. The player buys it on the street (`src/ui/street.ts`), which opens from the break and leads between the venues.
- `src/sushi`: the third venue, the sushi bar Kolem dokola, split the same way and for one player only. Prices, pace and the shape of the belt are in `content.ts`, the rules of a shift in `shift.ts`, what the player owns and can buy in `save.ts`, the drawings in `art.ts`, the shift on screen in `view.ts` and the break in `breakView.ts`. The house is paid from both older purses, and the house of the fourth venue, Papillote, from all three; the prices are `SUSHI_HOUSE` and `PAPILLOTE_HOUSE` in `src/game/content.ts`.
- `src/papillote`: the fourth and last venue, Papillote, which the player builds, for one player only. The pace of a shift, what guests like and the prices of dish parts are in `content.ts`, and `types.ts` has the shapes the other files share. As in the other venues, `shift.ts` holds the rules of a shift, `save.ts` what the player owns, `view.ts` the shift on screen and `breakView.ts` the break. The rest is split by subject, the rules apart from the screens and the texts (`*Texts.ts`, which `src/i18n` includes):
  - `build.ts` says where things may stand and what building costs, `room.ts` finds the way around the room, and `roomArt.ts` draws it for both the shift and the break.
  - `dishes.ts` has the harmony and the prices of composed dishes and the named combinations, `menu.ts` what the player does with dishes during the break, and `tastes.ts` the kinds of guests.
  - `reputation.ts` turns content guests into stars, and `critic.ts` judges for the fifth one. `feastView.ts` is the final scene after it.
  - `advice.ts` picks what held a shift up most, for the receipt, and `guide.ts` says what to teach a new owner next.
- `src/ui`: screens, drawings and sounds. Drawings are SVG, but `picture.ts` turns each into a bitmap; tablets are too slow to draw the paper shadows again with every move. Whatever moves all the time gets a layer of its own with `will-change`.
- `src/ui/shop.ts`: the shop, one card with tabs that opens from the break of every venue in the game for one. Each tab is a page of its own: cooks (`staff.ts`), hats and the look (`wardrobe.ts`) and records (`gramophone.ts`). The street (`street.ts`) uses the same card but has a button of its own. The game for two only has the gramophone, with every record for free. Prices of hats are in `HATS` in `src/game/content.ts`. Hats exist only in the game for one. Those without a price are earned in the finale of Papillote, and the wardrobe does not mention them until then.
- `src/music`: music computed right in the browser. Notes and the entry of instruments are in `tunes.ts`, the accompaniment in `arranger.ts`, the instruments in `band.ts`. The records of the sushi bar and of the fourth venue have arrangements of their own in `sushiArranger.ts` and `papilloteArranger.ts`. Each venue after the burger bar comes with a record of its own and two more to buy; every record owned plays in all venues.
- `src/net`: the two-player game. One player's browser computes the shift (`hostShift.ts`); the other one follows it and sends commands (`guestShift.ts`). The first meeting is in `pairing.ts`, the shared break in `duoBreak.ts`, and the alternation of shifts and breaks in `session.ts`. A shared restaurant (`shared.ts`) is a burger bar. The devices send it to each other in the shape of version 3, which every published version reads, because one of them may still have an older page open.
- `src/game/save.ts`: the saved game, version 4: what belongs to the player (`player`), where they are (`venue`) and all four venues side by side (`venues`). It is read field by field, so a damaged file does no harm. `migrate.ts` turns every older version into the current one and is the only place that knows them. `src/slots.ts` rewrites stored games when the page loads, and neither reads nor overwrites a game from a newer version. The reasons are in `docs/adr/0004-hrac-a-podniky-v-ulozene-hre.md`.
- `src/storage.ts`: the only way to the browser's storage. On import it moves whatever is stored under the working title (`undercooked.`) to `papillote.` and removes the old keys.
- `src/i18n`: the texts. English (`en.ts`) is the source of truth, and the build fails when another language lacks a text. The browser's language decides at first; the player can switch in the settings (`src/ui/settings.ts`), which also hold the volume.
- `relay`: the relay on Cloudflare that passes messages between the two players.
- `test/migrate.test.ts` and `test/storage.test.ts`: games written by older versions, kept in `test/saves`, and their rewriting in the browser. A change of the shape needs a new version, a step in `migrate.ts` and a sample here.
- `test/mixedVersions.test.ts`: two players of whom one has the published version 3.2.2, taken from its tag in git. Without the tag the test is skipped.
- `test/venues.test.ts`: what the venues share in a saved game, what they must never mix, and how the houses are bought.
- `test/bistro.test.ts`: the rules of the bistro, and a simulated player who plays 25 shifts from the first two tables to the grown bistro.
- `test/sushi.test.ts`: the rules of the sushi bar, and simulated players compared with a real shift. `test/sushiPrices.test.ts` checks that every roll and upgrade earns back its price.
- `test/papillote*.test.ts`: the rules of Papillote, one file for each subject above. `papilloteJourney.test.ts` plays from the empty room to the fourth star and guards the pace, and `papilloteProfit.test.ts` checks that helping the staff pays off. Both use the simulated player in `papillotePlayer.ts`.
- `test/journey.test.ts`: simulated people play the whole way from the burger bar to the grown sushi bar, to guard the pace of all three venues together.
- `test/balance.test.ts`: a simulated player plays 30 shifts and guards the pace of progress, when the bistro becomes affordable, and that hiring cooks pays off.
- `test/profit.test.ts`: compares what a shift brings in the three grown venues. Each next one should earn about as much as the one before, or slightly more.

## Stars of a dish

In the burger bar every dish can be cooked at one of four levels, shown as stars; the code calls them tiers. The player picks the level during the break. The numbers are in `TIER` and `PACE` in `src/game/content.ts`, the rules in `src/game/shift.ts`. The bistro and the sushi bar have stars of their own, described below; unlocking them is shared by all venues in `src/game/mastery.ts`, and so are the buttons in `src/ui/stars.ts`.

| | 1★ Apprentice | 2★ By the Book | 3★ By Heart | 4★ Master |
|---|---|---|---|---|
| Recipe | shown | shown | hidden | hidden |
| Order of ingredients | any | the right one | any | the right one |
| Pay | 1× | 1.25× | 1.5× | 2× |
| Extra ingredients on the table | 4 | 5 | 6 | 7 |
| of which lookalikes, at most | 0 | 1 | 2 | 3 |
| Swapping | no | no | every 1.5 s | after each right pick |
| Dishes needed to unlock the next star | 4 | 6 | 8 | – |

- **Swapping** makes two random ingredients not picked yet change places. At 3★ it runs on a timer, which picking neither triggers nor resets. At 4★ there is no timer: each right pick except the last one causes a swap, a mistake does not. The two are chosen from everything on the table, so the swap does not give away what belongs to the recipe.
- **Lookalikes** are easy to mistake for an ingredient of the recipe, such as garlic for onion or sugar for salt.
- **A mistake** takes 2 s off the time to cook. When the order matters, a right ingredient picked too early is a mistake too.
- **Peeking** at a hidden recipe shows it for 2 s. The dish then pays 1× and does not count toward the next star.
- **A perfect dish**, with no mistake and no peeking, pays 10% more at every level.
- **Unlocking** counts only dishes cooked at the highest level unlocked so far. Each dish has its own stars.
- **The same at every level:** the time to cook and the ingredients used up.
- **Hired cooks** always get the 1× price and earn no stars.
- **In the game for two** the unlocked stars are shared, but each player picks their own level.

### In the bistro

Packing a dish follows the same four levels, with these differences (`BISTRO_TIER` and `PACE` in `src/bistro/content.ts`):

- **Pay** is 1×, 1.2×, 1.35× and 1.6×. There is no extra pay for a perfect dish.
- **Extra ingredients** are 5, 5, 6 and 7.

### In the sushi bar

There is no recipe to remember, so the stars change the cutting (`ROLL_TIER` in `src/sushi/content.ts`):

| | 1★ Apprentice | 2★ By Eye | 3★ Quick Hand | 4★ Master |
|---|---|---|---|---|
| Marks | almost even | anywhere | almost even | anywhere |
| Knife | 1× | 1× | 1.3× faster | 1.5× faster |
| Pay for a precise plate | 1× | 1.15× | 1.3× | 1.55× |

- **A crooked plate** always pays 60% of the 1★ price, so a level too hard for the player brings little.
- **The pay grows more slowly than in the burger bar** because a faster knife also gets more rolls done.
- **Unlocking** counts only rolls with all three cuts precise.
- **Marks** always keep far enough from each other to be cut in one pass (`apart` in `PACE`).

In both venues the stars earned during a shift are saved when it ends, like the coins.

## Papillote

The dishes here have no levels. The stars of Papillote are its reputation, from one to five, and a star once earned is never lost.

- **A dish** has four parts: the main ingredient, the way of cooking, the side and the seasoning. The way of cooking decides which station it needs. How the parts go together gives one to three hearts, which the player learns by paying for a tasting. The tables and prices are in `src/papillote/dishes.ts`.
- **Named combinations** (`SPECIALS`) have a name and a picture of their own and earn more. A tasting uncovers them.
- **Guests** are of five kinds (`tastes.ts`). Those who find a dish they like pay more and wait longer (`TASTE` in `content.ts`). The break shows which kind will mostly come.
- **Work in a shift** is taking orders, cooking, carrying and clearing. The staff do it on their own (`DUTIES`), the player can do all of it, and only the player calms guests.
- **Reputation** weighs waiting, hearts, favourite dishes and decoration (`REPUTATION` in `reputation.ts`). Every star brings more guests, who are less patient, and unlocks things to buy (`LOCKS` in `build.ts`). The third star brings a second cook.
- **Training** of the staff is paid (`TRAINING_PRICES` in `save.ts`). The player gets faster for free, by doing the work (`PRACTICE`).
- **The critic** alone gives the fifth star. The player can invite them with four stars and a full menu, as many times as it takes. What they want is in `CRITIC` in `critic.ts`.
- **The finale** opens on the break after the fifth star and gives three hats. Until it has been seen to its end, it opens again after a reload.

The shift knows nothing about the saved game: `setupOf` in `save.ts` prepares what it starts from, and `bookShift` books its result once it is over.

## The relay for two players

Run it locally with `npm install && npm run dev` in the `relay` folder. `npm run deploy` uploads it to Cloudflare. It is deployed separately from the game.

The pages allowed to use the relay belong in `GAME_HOSTS` in `relay/wrangler.jsonc`, and the address of the relay in `src/net/relay.ts`.

## Prototypes

The author's local branches, not published on GitHub: `prototype/visual-styles` holds the visual prototypes, `prototype/music` the samples from which the music was chosen.
