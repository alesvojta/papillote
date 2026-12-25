# Každý podnik má vlastní kasu a další podniky se do uložené hry přidávají

_Kasy po podnicích platí dál. Tvar uložené hry od verze 4 popisuje [záznam 0004](0004-hrac-a-podniky-v-ulozene-hre.md)._

Hráč může mít víc podniků a v každém začíná od začátku. Mince, směny, zásoby, recepty a vylepšení proto patří podniku a mezi podniky se nepřevádějí. Jméno, vzhled a koupené desky patří hráči. Co hraje na gramofonu, si pamatuje každý podnik zvlášť.

Uložená hra zůstává ve verzi 3. Její nejvyšší úroveň je dál hráč a burgrárna, bistro je v novém poli `bistro`, které je `null`, dokud ho hráč neotevře. Bistro má vlastní suroviny, recepty a vylepšení i vlastní čtení ze souboru. Jeho pravidla dostanou jen data bistra, takže na kasu burgrárny nedosáhnou.

Sushi bar je stejným způsobem v poli `sushi`. Otevřít ho může jen hráč, který má bistro, proto se bez bistra při čtení zahodí.

Podnik Papillote je stejným způsobem v poli `papillote` a bez sushi baru se při čtení zahodí. Místnost a složená jídla se ukládají tak, jak je hráč postavil. Čtení vynechá jen to, co by v nich být nemohlo; jestli ke všemu vede cesta, hlídá až stavba.

Pole `venue` říká, ve kterém podniku hráč je, a hra v něm příště pokračuje.

## Zvažované možnosti

- **Nová verze se seznamem rovnocenných podniků**: vypadá souměrněji, ale musela by se převést každá uložená hra, soubor i společná restaurace. Dosud zveřejněná hra by nový formát nepřečetla a pozici by ukázala jako prázdnou.
- **Každý podnik pod vlastním klíčem v úložišti**: export, import a mazání by musely držet víc částí pohromadě a mohly by se rozejít.
- **Společná kasa**: s mincemi z burgrárny by hráč v novém podniku přeskočil celý začátek.

## Důsledky

- Starší uložené hry se načtou beze změny. Když starší verze hry otevře novější pozici, bistro nevidí a při uložení ho zahodí.
- Společná restaurace používá stejná data jako burgrárna. Ostatní podniky se z ní při čtení vždy odstraní.
- Další podnik přidá další pole. Koupě placená z více kas je možná, musí ale vzniknout jako výslovná akce nad celou uloženou hrou.
- Směna v bistru, v sushi baru i v podniku Papillote připíše tržbu do kasy až na konci, takže předčasně opuštěná směna nic nezmění.
