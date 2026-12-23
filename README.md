# Papillote

**Restaurace, kde se nestíhá.**

Inkrementální hra o vaření na čas pro prohlížeč (počítač a tablet). Na směnách plníš objednávky, o přestávkách rozvíjíš restauraci.

*An incremental time-management cooking game for the browser. Currently in Czech; English is planned.*

**[Hrát](https://alesvojta.github.io/papillote/)**

## Spuštění

```sh
npm install
npm run dev      # hra běží na http://localhost:5173, vypíše i adresu pro tablet ve stejné síti
npm test         # pravidla hry a simulace balancu
npm run build    # statické soubory do dist/
```

## Struktura

- `src/game`: pravidla bez vykreslování. Ceny, recepty a tempo jsou v `content.ts`, pohyb postavičky v `movement.ts`.
- `src/ui`: obrazovky, kresby a zvuky.
- `src/music`: hudba počítaná přímo v prohlížeči. Noty a nástup nástrojů jsou v `tunes.ts`, nástroje v `band.ts`.
- `src/net`: hra ve dvou. Směnu počítá prohlížeč jednoho hráče (`hostShift.ts`), druhý ji sleduje a posílá příkazy (`guestShift.ts`). První spojení je v `pairing.ts`, společná přestávka v `duoBreak.ts` a střídání směn a přestávek v `session.ts`.
- `relay`: prostředník na Cloudflare, který mezi nimi předává zprávy. Doma ho spustí `npm install && npm run dev` v této složce. `npm run deploy` ho nahraje na Cloudflare. Stránky, ze kterých se smí hrát, patří do `GAME_HOSTS` ve `wrangler.jsonc`, adresa prostředníka do `src/net/relay.ts`.
- `src/i18n`: texty.
- `test/balance.test.ts`: simulovaný hráč odehraje 25 směn a hlídá tempo postupu i to, že se vyplatí najmout kuchaře.
- `GLOSSARY.md`: pojmy, které v projektu používáme.

Vizuální prototypy jsou ve větvi `prototype/visual-styles`. Ukázky, ze kterých se vybírala hudba, jsou ve větvi `prototype/music`.

## Licence

[MIT](LICENSE). Písmo Patrick Hand má vlastní licenci SIL Open Font License.
