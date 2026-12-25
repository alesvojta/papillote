# Papillote

**The restaurant that can't keep up: an incremental cooking game against the clock, playable in the browser.** Cook what the guests order, carry it to the pass while it still earns the bonus, and spend each break turning a tiny kitchen into a better one. Play alone, or share one kitchen with a friend.

### [▶ Play Papillote](https://alesvojta.github.io/papillote/)

Free, no account, no download. In English and Czech.

![A shift in full swing: two hired cooks at their boards, four guests waiting and a finished milkshake on the counter](docs/images/kitchen.jpg)

## How it plays

- **Cook against the clock.** Click an order, and the cookbook opens. Pick the right ingredients from the table before the time runs out, and mind the lookalikes.
- **Be quick.** A dish served while its slip is still golden pays up to 30% more, and the bonus fades with time. Guests who wait too long leave hungry.
- **Learn it by heart.** Every recipe has four tiers, from Apprentice to Master. The higher ones pay more, but they want the right order, or hide the recipe altogether.
- **Use the break.** Between shifts there is no clock. Buy ingredients, learn recipes, choose up to four of them for the menu, and pick upgrades.
- **Hire cooks.** They make their own dish and bring in more guests. You still carry the plates.
- **Put a record on.** The gramophone plays its tunes live, computed right in your browser.

| Cookbook | Break | Two players |
|---|---|---|
| [![The cookbook open at the Farm Burger, with ingredients laid out on the right page](docs/images/cookbook.jpg)](docs/images/cookbook.jpg) | [![The break with the menu, the stock, the upgrades and a picture of the burger bar](docs/images/break.jpg)](docs/images/break.jpg) | [![Alex and Robin cooking in one kitchen](docs/images/two-players.jpg)](docs/images/two-players.jpg) |

## The burger bar is only the beginning

Learn enough recipes and a way out to the street opens. There is an empty house for sale, and it costs a lot more than anything in your kitchen. Keep saving: behind its door the rules change, and what you know about burgers will only get you so far.

It is not the last house on the street, either. What goes on in the others is for you to find out.

## Two players, one kitchen

Each of you plays on your own device, and you work on the same orders together. One starts a shared restaurant and sends the other a four-letter code or a link. The code is needed only the first time; after that, you both just open the restaurant.

The shared restaurant is separate from your own games and belongs to both of you equally. Each player can use a different language. There are no hired cooks in it, and no street: you have each other.

## Good to know

- Best on a computer; it also runs on a tablet.
- Progress is saved in your browser. The title screen can save a game to a file and load it back.
- The game for two needs an internet connection throughout.
- Keys: `Esc` closes the cookbook or pauses.

## Vibe coded

This project was entirely vibe coded. All of the code was written by an AI ([Claude Code](https://claude.com/claude-code)). The human author directed the game design, played and tested it, and decided on its look, its sound and its words.

## Development

Requires Node.js and npm.

```sh
npm install
npm run dev      # dev server
npm test         # tests, including a simulated player who guards the balance
npm run build    # typecheck + production build into dist/
```

How the code is organised, what the stars of a dish do and how to run the relay for two players is in [docs/development.md](docs/development.md). The project vocabulary is in [GLOSSARY.md](GLOSSARY.md) and the design decisions in [docs/adr/](docs/adr/), both in Czech.

## License

[MIT](LICENSE). The Patrick Hand font has its own license, the SIL Open Font License.
