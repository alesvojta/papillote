# Development

`npm run dev` serves the game at http://localhost:5173 and also prints an address for a tablet on the same network. Every push to `main` publishes the game to GitHub Pages.

## Versions

The version is in `package.json` and the settings show it. A new venue raises the first number, a new feature the second, fixes and tuning the third. Raise it with `npm version <number> --no-git-tag-version` before publishing, and tag the published commit `v<number>`.

## Structure

- `src/game`: the rules, without any drawing. Prices, recipes and pace are in `content.ts`, the movement of the player character in `movement.ts`.
- `src/bistro`: the second venue, the bistro U Reného, with its own rules, content, saved data and screens. The player buys it on the street (`src/ui/street.ts`), which opens from the break and leads between the venues.
- `src/sushi`: the third venue, the sushi bar Kolem dokola, split the same way and for one player only. Prices, pace and the shape of the belt are in `content.ts`, the rules of a shift in `shift.ts`, what the player owns and can buy in `save.ts`, the drawings in `art.ts`, the shift on screen in `view.ts` and the break in `breakView.ts`. The house is paid from both older purses; its price is `SUSHI_HOUSE` in `src/game/content.ts`.
- `src/ui`: screens, drawings and sounds. Drawings are SVG, but `picture.ts` turns each into a bitmap; tablets are too slow to draw the paper shadows again with every move. Whatever moves all the time gets a layer of its own with `will-change`.
- `src/music`: music computed right in the browser. Notes and the entry of instruments are in `tunes.ts`, the accompaniment in `arranger.ts`, the instruments in `band.ts`. The records of the sushi bar have arrangements of their own in `sushiArranger.ts`. The bistro and the sushi bar each come with a record of their own and two more to buy; every record owned plays in all venues.
- `src/net`: the two-player game. One player's browser computes the shift (`hostShift.ts`); the other one follows it and sends commands (`guestShift.ts`). The first meeting is in `pairing.ts`, the shared break in `duoBreak.ts`, and the alternation of shifts and breaks in `session.ts`.
- `src/i18n`: the texts. English (`en.ts`) is the source of truth, and the build fails when another language lacks a text. The browser's language decides at first; the player can switch in the settings (`src/ui/settings.ts`), which also hold the volume.
- `relay`: the relay on Cloudflare that passes messages between the two players.
- `test/venues.test.ts`: what the three venues share in a saved game, what they must never mix, and how the houses are bought.
- `test/bistro.test.ts`: the rules of the bistro, and a simulated player who plays 25 shifts from the first two tables to the grown bistro.
- `test/sushi.test.ts`: the rules of the sushi bar, and simulated players compared with a real shift. `test/sushiPrices.test.ts` checks that every roll and upgrade earns back its price.
- `test/journey.test.ts`: simulated people play the whole way from the burger bar to the grown sushi bar, to guard the pace of all three venues together.
- `test/balance.test.ts`: a simulated player plays 30 shifts and guards the pace of progress, when the bistro becomes affordable, and that hiring cooks pays off.

## The relay for two players

Run it locally with `npm install && npm run dev` in the `relay` folder. `npm run deploy` uploads it to Cloudflare. It is deployed separately from the game.

The pages allowed to use the relay belong in `GAME_HOSTS` in `relay/wrangler.jsonc`, and the address of the relay in `src/net/relay.ts`.

## Prototypes

The author's local branches, not published on GitHub: `prototype/visual-styles` holds the visual prototypes, `prototype/music` the samples from which the music was chosen.
