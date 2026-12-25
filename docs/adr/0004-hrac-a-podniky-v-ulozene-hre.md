# Uložená hra odděluje hráče od podniků a všechny podniky jsou si rovné

Uložená hra vznikla v době, kdy existovala jen burgrárna. Její mince, zásoby a recepty proto ležely na nejvyšší úrovni vedle jména a vzhledu hráče, kdežto další podniky měly každý své pole. Hra teď přechází na verzi 4, kterou stejně používá v paměti i v úložišti:

- `player`: jméno, vzhled, čepice a desky, tedy to, co hráče provází všude.
- `venue`: podnik, ve kterém hráč je.
- `venues`: `burgers`, `bistro`, `sushi` a `papillote`. Neotevřený podnik je `null`, burgrárna je otevřená vždy.

Pravidla burgrárny dostanou jen data burgrárny, stejně jako to už dřív platilo u ostatních podniků.

Všechno, co hra ví o starších verzích, je v `src/game/migrate.ts`. Starý tvar se nejdřív převede na nový a teprve ten se čte pole po poli. Hra tak načte každou starší pozici i soubor a při spuštění přepíše všech šest pozic v prohlížeči.

Společná restaurace je burgrárna, ne celá hra pro jednoho. Ukládá se jako `burgers` spolu se dvěma hráči, jejich volbou obtížnosti a klíčem místnosti. **Mezi zařízeními ale dál putuje ve tvaru verze 3.** Stránka může zůstat otevřená nebo v mezipaměti celé dny, takže jeden z dvojice může hrát ještě starou verzi. Tvar zpráv proto na verzi uložené hry nezávisí.

## Zvažované možnosti

- **Nechat verzi 3**, jak rozhodl záznam 0003: nic by se nepřevádělo, ale s každým podnikem by bylo hůř poznat, co patří hráči a co burgrárně.
- **Číst oba tvary na jednom místě bez převodu**: starý tvar by prorostl do čtení všech podniků a nikdy by nešel vyřadit.
- **Posílat mezi zařízeními nový tvar**: zveřejněná verze by ho odmítla. Zakladatel se starou stránkou by druhému hráči přepsal novější postup, aniž by to kdokoli z nich zjistil.
- **Přidat zprávám číslo verze a při neshodě požádat o obnovení stránky**: stará verze by takovou zprávu stejně nepoznala. Dokud stačí společný tvar, hráči nemusí nic řešit.

## Důsledky

- Pozice se přepíše jedním zápisem a jen tehdy, když se podařilo přečíst starý i nový tvar. Co přečíst nejde, zůstane, jak bylo. Když je úložiště plné, zůstane starý tvar, ze kterého se dá hrát dál.
- Hru z budoucí verze tahle verze nečte ani nepřepíše. Místo pozice ukáže výzvu k obnovení stránky.
- Dřív zveřejněná hra novou pozici ani soubor nenačte.
- Kdo změní tvar burgrárny, musí hlídat i zprávy mezi zařízeními. Hru se zveřejněnou verzí na druhé straně zkouší `test/mixedVersions.test.ts`.
- Další změna tvaru znamená novou verzi, další krok v `migrate.ts` a ukázku staré pozice v `test/saves`.
