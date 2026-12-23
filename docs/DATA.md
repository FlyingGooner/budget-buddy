# Budget buddy – dataformat

All data ligger i `localStorage` under `bb.data` (JSON). `loadData()` i `store.js` validerar allt och bygger nya objekt av kända fält; okända fält tas bort. Ändras formatet: ändra `loadData()`, `packData()`/`unpackData()` och den här filen tillsammans, och höj `DATA_VERSION` med en funktion i `MIGRATIONS` om ett fält byter betydelse.

Belopp är heltal i ören (minsta enheten) i hemvalutan, även sparkontons saldon (från v8, 2026-12-23). Månader skrivs `YYYY-MM`; med lönedag är `2026-12` perioden från lönen i december till dagen före lönen i januari (v10, se `payday` nedan). Id är korta strängar (`isId`).

## Rot

| Fält | Typ | Betydelse |
|---|---|---|
| `version` | heltal | Dataversion, nu `9` (`DATA_VERSION`). Äldre data går genom `migrate()`. |
| `settings` | objekt | Se nedan. |
| `recurring` | lista | Återkommande poster (max `MAX_RECURRING`). |
| `oneOffs` | lista | Avvikelser – engångsposter en viss månad (max `MAX_ONEOFFS`). |
| `adjustments` | `{ månad: { postId: belopp } }` | Annat belopp för en återkommande post en viss månad. `0` = hoppa över. |
| `accounts` | – | Borttaget i v9 (2026-12-23). Äldre data: se *accounts* nedan. |
| `closed` | – | Borttaget 2026-12-23 (Stäng månad). Läses inte; se `carry`. |
| `carry` | – | Borttaget 2026-12-23. Äldre data: varje månad i `carry` blir avvikelsen *Kvar från förra månaden* (beloppet i `closed`) i månaden efter, id `carryÅÅÅÅMM`. |
| `trash` | lista | Papperskorg, 30 dagar. Inte i exporten. |

## settings

| Fält | Betydelse |
|---|---|
| `categories` | `[{ id, name, type: 'income'\|'expense' }]`, max 60. `savings` = Sparande, `other`/`income-other` = reserv. |
| `people` | `[{ id, name }]`. En post utan person är gemensam. |
| `home` | Hemvaluta: SEK, EUR, USD, GBP, NOK eller DKK. |
| `payday` | Heltal 1–28, förval 25 (v10, 2026-12-23). Perioden `YYYY-MM` börjar lönedagen i den månaden (bankdagen före vid helg eller röd dag). 1 = kalendermånader; data från före v7 utan lönedag får 1. Data från före v9 med lönedag flyttas en månad framåt vid inläsning (då hette nyckeln 2026-11 December). Med i backupen när den inte är 25. |
| `startBalance`, `startMonth` | Borttaget 2026-12-23 (Startsaldo). Läses inte. |
| `rates`, `ratesDate` | Appens inbyggda kurser (öre per enhet), för byte av hemvaluta. Egna kurser (`ratesOwn`) borttagna 2026-12-23; läses inte och följer inte med i exporten. |
| `sort`, `catsV` | Sortering i Alla poster; engångstillägg av kategorier (äldre data). |

## recurring

`{ id, name, type: 'income'|'expense', amount, category, person, start, end, src? }` – gäller varje månad från `start` till `end`.

- `card` (2026-11-23, borttaget 2026-12-23): läses inte längre. En äldre kortpost blir en vanlig kostnad; har den `amount` 0 blir den senast ifyllda fakturan (justeringen) det ordinarie beloppet.
- `every` (borttaget i v9, 2026-12-23): allt återkommande gäller varje månad. En äldre kostnad med `every` 2, 3 eller 12 blir engångsposter i sina månader, två år bakåt och ett år framåt från uppgraderingen (med månadens justering; 0 = ingen post).
- `end`: sista månaden (eller `null`).
- `src` (v3): bara för kostnader i kategorin Sparande – varifrån sparandet kommer. Saknas = från lönen (en vanlig kostnad, minskar Efter räkningar). `'pre'` = dras före nettolönen, `'extra'` = utöver lönen (t.ex. en gåva direkt till sparkontot). Båda räknas som sparat men minskar inte Efter räkningar. Äldre data med `pre: true` blir `src: 'pre'`. Från v4 flyttas poster med `src` som är kopplade till ett sparkonto dit (`pre` resp. `deposits`) och tas bort som poster; nytt sparande före lön och insättningar fylls i på kontot.

## oneOffs

`{ id, month, name, type, amount, category, person, src? }` – gäller bara `month`. `src` som ovan.

## accounts (borttaget i v9)

Sparkonton togs bort 2026-12-23: sparande är en vanlig kostnad i kategorin Sparande. Vid uppgradering blir ett kontos `pay` (`{ amount, from, end? }`, sparande från lönen) en återkommande kostnad i kategorin Sparande med kontots namn. Saldon (`balances`), `feeds` och de fält som togs bort i v8 (`currency`, `hidden`, `goal`, `pre`, `deposits`) läses inte. En äldre export med `accounts` läses in på samma sätt.

## trash

`[{ d: 'YYYY-MM-DD', rec | one: posten, adj?: { månad: belopp } }]`

- `adj`: en återkommande posts avvikande belopp, läggs tillbaka vid återställning.
- `acc` och `accs` (sparkonton) läses inte från v9.

## Export och backup

Exporten har `version`; en export utan version räknas som version 1 och uppgraderas vid import.

`exportText()` skriver `{ app, format, exported, data }` där `data` är `packData()`: samma fält men utan standardvärden, `type` som `i`/`e`, och utan `trash` och sortering. `importText()` → `unpackData()` → `loadData()`.

## Versioner
- v11 (2026-12-23): engångsposter med namnet *Kvar från förra månaden* (utfall, sparas under månaden efter) flyttas en månad bakåt vid inläsning av v9/v10-data med lönedag > 1.
