# Dvojici spojuje tajný klíč a směny počítá vždy zakladatel

Prostředník nic neukládá a nezná účty, takže obě zařízení musí samy vědět, kam patří. Společná restaurace má proto dlouhý náhodný klíč, který je zároveň jménem místnosti u prostředníka. Čtyřpísmenný kód z pozvánky vede jen do dočasné místnosti, kde si zařízení klíč předají. Kód by šel uhodnout, ale platí jen po dobu, kdy je pozvánka otevřená.

Restauraci má na starosti prohlížeč zakladatele: počítá směny a o přestávce určuje pořadí nákupů. Role je součástí uložené restaurace, takže nezáleží na tom, kdo ji otevře první.

## Zvažované možnosti

- **Počítá ten, kdo otevře první**: role by se měnily a při současném otevření by se o ně muselo rozhodovat. Protože se bez druhého hráče stejně nehraje, nic by to nepřineslo.
- **Kód jako trvalé jméno místnosti**: kdokoli by ho mohl uhodnout a sednout si na místo jednoho z dvojice.

## Důsledky

- Kdo má klíč, patří do restaurace. Je i v souboru s uloženou hrou, takže soubor nemá smysl zveřejňovat.
- Nová pozvánka klíč změní a tím odpojí zařízení, které na daném místě hrálo dřív.
- Když zakladatel během směny obnoví stránku, směna se ztratí. Druhému hráči se totéž nestane.
