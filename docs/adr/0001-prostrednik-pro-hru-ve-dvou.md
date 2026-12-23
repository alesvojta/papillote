# Hru ve dvou spojuje malý prostředník na Cloudflare

Hra je sada statických souborů na GitHub Pages, které neumí předávat zprávy mezi dvěma prohlížeči. Pro hru ve dvou proto přidáváme malého prostředníka na Cloudflare (Durable Objects, bezplatný tarif). Směna se počítá v prohlížeči jednoho z hráčů a prostředník jen předává zprávy, žádný postup neukládá. Hra pro jednoho na něm nezávisí.

## Zvažované možnosti

- **Přímé spojení prohlížečů (WebRTC) přes veřejnou seznamovací službu**: nepotřebuje účet ani nasazení, ale v některých sítích se spojení nepovede a výpadek cizí služby nemůžeme ovlivnit. Spolehlivé spojení je důležitější než mít všechno na GitHubu.
- **Jen stejná síť, server na počítači jednoho z hráčů**: nejde hrát na dálku.

## Důsledky

- Prostředník se nasazuje zvlášť a vyžaduje účet u Cloudflare. Kdo si hru zkopíruje, nasadí si vlastního.
- Denní limit sdílejí všichni, kdo hrají přes stejného prostředníka. Po jeho vyčerpání se hra ve dvou do dalšího dne zastaví.
- Když se zavře prohlížeč, ve kterém se směna počítá, směna se ztratí a restaurace se vrátí do přestávky před ní.
