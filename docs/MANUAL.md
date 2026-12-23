# Budget buddy – så använder du appen

Samma text finns i appen under **Inställningar → Allmänt → Hjälp och manual**. Skriv bara här: Hjälp i `index.html` byggs från den här filen med `node tools/build-help.mjs` (eller `tools/build-help.ps1`).

## Kom igång
- Under **Månad** finns knappen **＋ Lägg till**. Välj **Inkomst** (lön efter skatt) eller **Kostnad** (hyra, el, lån, sparande …). Sedan **Återkommande** (varje månad) eller **Engång** (bara månaden du tittar på, t.ex. en bonus, en resa eller en kvartalsräkning).
- Allt återkommande läggs in en gång och gäller sedan varje månad. Appen räknar ut vad som blir kvar.

## Månad
- Överst står **Kvar från** förra månaden (t.ex. *Kvar från december* i januari): det du fyllde i (raden syns bara när något är ifyllt).
- **✎ Fyll i vad som blev kvar** (under stapeln): skriv in vad som fanns kvar på kontot, t.ex. den 24:e. Beloppet blir inkomsten **Kvar från förra månaden** i nästa månad. Skriv -500 om kontot var minus. Tryck på raden igen för att ändra eller ta bort.
- **Efter räkningar** under det är det som blir över efter kostnader och sparande – pengarna att leva på (mat, nöjen och annat rörligt). Varje månad är en kalendermånad (1–31). Under beloppet jämförelsen med förra månaden, och stapeln visar vart inkomsten går. Beloppen finns i korten nedanför.
- **Inkomster** och **Kostnader** ligger i samma kort och är hopfällda – tryck på en rad för att se den. Kostnaderna är grupperade per kategori. Under dem står **Efter räkningar** (inkomster minus kostnader, samma belopp som överst) och **Sparat i månaden** med andel av inkomsten.
- Tryck på en post för att ändra beloppet den här månaden – skriv 0 om den inte blir av, eller det vanliga beloppet igen. Under **Mer** finns **Ändra posten (alla månader)** (namn, belopp, kategori, period) och **Ta bort** (posten hamnar i papperskorgen). **+ Lägg till i Boende** lägger till en kostnad med samma kategori och person.
- Vill du avsluta en post, fyll i **Till månad**. Poster som har slutat eller inte börjat syns i de månader de gäller.
- Byt månad med **◀ ▶** eller svep. Tryck på **Månad** i menyn för att komma tillbaka till aktuell månad.

## Sparande
- Sparande är en vanlig kostnad i kategorin **Sparande**: **＋ Lägg till → Kostnad → Återkommande**, t.ex. *Buffert 2 000 kr*. Det minskar Efter räkningar och räknas i **Sparat i månaden**.

## Kreditkort
- Lägg in fakturan som en vanlig kostnad (kategorin Kreditkort). Skiljer sig fakturan en månad, ändra beloppet för just den månaden.

## Personer och kategorier
- Valfritt: lägg till personerna i hushållet under **Inställningar → Hushåll**. Varje post kan då höra till en person eller vara gemensam, och kortet visar In, Ut och Efter räkningar per person. **Delat lika** visar vad som blir kvar per person om det gemensamma delas lika.
- Kategorierna kan byta namn, läggas till och tas bort.

## Valuta och kurser
- Hemvalutan väljs under **Inställningar → Valuta** (kronor, euro, dollar, pund, norska eller danska kronor). Byter du räknas alla belopp om (Ångra finns).
- Appen har ECB:s referenskurser inbyggda. De uppdateras varje vardag när appen uppdateras – appen hämtar aldrig kurser själv. Egna kurser går att skriva in under **Valutakurser**.

## Papperskorg
- Poster och engångsposter du tar bort ligger i **Papperskorg** under Inställningar → Allmänt i 30 dagar och kan tas tillbaka med **Återställ**.

## Backup och flytt
- Under **Inställningar → Allmänt → Data**: tryck **Spara backup-fil** då och då. För att läsa tillbaka: **Läs in backup-fil**, kontrollera och tryck **Ersätt** (Ångra finns).
- Filen låses alltid med **din kod** (Visa, Kopiera, Ny kod). Spara koden i din lösenordshanterare – på en ny telefon behöver du den.
- Under **Fler val**: Exportera CSV, Välj egen kod och Radera all data.

## Varför din data är säker här
- **Ingen server att hacka.** Din data finns bara i din telefon.
- **Inget att sälja.** Inget konto, ingen analys, ingen reklam. Webbläsaren spärrar tekniskt alla anrop ut.
- **Låst backup.** Backup-filen krypteras med AES-256 och din kod.
- **Öppen kod** på GitHub. Lås telefonen med kod och håll den uppdaterad.

## Installera som app

![Android: Chrome-menyn ⋮ → Installera app](manual/install-android.webp)
- **Android (Chrome):** öppna appens länk, tryck ⋮ uppe till höger och välj **Installera app**.

![iPhone: Safari → Dela → Lägg till på hemskärmen](manual/install-ios.webp)
- **iPhone (Safari):** öppna länken i Safari, tryck **Dela** (rutan med pilen) och välj **Lägg till på hemskärmen** → **Lägg till**.
- Installerad fungerar appen som en vanlig app, även utan nät.
- Rensar du webbplatsdata försvinner allt – spara en backup-fil då och då.

## Bakåt
- Bakåtknappen stänger först den öppna rutan, sedan markeringsläget, sedan går den tillbaka genom flikarna.
