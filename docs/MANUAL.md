# Budget buddy – så använder du appen

Samma text finns i appen under **Inställningar → Allmänt → Hjälp och manual**. Skriv bara här: Hjälp i `index.html` byggs från den här filen med `node tools/build-help.mjs` (eller `tools/build-help.ps1`).

## Kom igång
- Under **Månad** finns knappen **＋ Lägg till**. Välj **Inkomst** (lön efter skatt) eller **Kostnad** (hyra, el, lån, sparande …). Sedan **Återkommande** (varje månad) eller **Engång** (bara månaden du tittar på, t.ex. en bonus, en resa eller en kvartalsräkning).
- Allt återkommande läggs in en gång och gäller sedan varje månad. Appen räknar ut vad som blir kvar.

## Månad
- **Utfall** (knappen till höger om beloppet Efter räkningar, **✎ Utfall**): skriv in vad som fanns kvar på kontot dagen före nästa lön. Beloppet står där (t.ex. i november: *Utfall +3 744 kr, dagen före decemberlönen*) men följer inte med till nästa månad – varje månad visar bara sin egen ekonomi. Skriv -500 om kontot var minus. Tryck på raden igen för att ändra eller ta bort. Knappen finns i innevarande och tidigare månader.
- **Efter räkningar** under det är det som blir över efter kostnader och sparande – pengarna att leva på (mat, nöjen och annat rörligt). Månaden går från lönedagen till dagen före nästa lön och heter efter lönen: med lönedag 25 är **December** 25 dec – 24 jan (under månadens namn står när lönen kommer och sista dagen, t.ex. *Lön 23 dec · till 24 jan*). Lönedagen väljer du under **Inställningar → Hushåll → Lönedag**; är den en helg eller röd dag börjar månaden bankdagen före. Väljer du den 1:a blir det vanliga kalendermånader. Stapeln under visar vart inkomsten går. Beloppen finns i korten nedanför.
- **Inkomster** och **Kostnader** ligger i samma kort och är hopfällda – tryck på en rad för att se den. Kostnaderna är grupperade per kategori. Under dem står **Sparat i månaden** med andel av inkomsten.
- Tryck på en post för att ändra beloppet den här månaden – skriv 0 om den inte blir av, eller det vanliga beloppet igen. Kryssa i **Nytt belopp varje månad från …** om beloppet ändras för gott (t.ex. ett nytt pris på bredbandet): då gäller det från den månaden och framåt, och tidigare månader behåller det gamla. Under **Mer** finns **Ändra posten (alla månader)** (namn, belopp, kategori, period) och **Ta bort** (posten hamnar i papperskorgen).
- Vill du avsluta en post, fyll i **Till månad**. Poster som har slutat eller inte börjat syns i de månader de gäller.
- Byt månad med **◀ ▶** eller svep. Tryck på **Månad** i menyn för att komma tillbaka till aktuell månad.

- **Visa alla kostnader** (överst under Kostnader) öppnar alla kategorier, så att du ser varje kostnad på en gång. **Fäll ihop kategorierna** stänger dem igen.
- **Ta bort eller flytta flera på en gång:** tryck länge på en rad. Tryck på raderna du vill ta bort – de får en bock – och sedan **Ta bort**. Återkommande poster tas bort i alla månader. Allt hamnar i papperskorgen och **Ångra** finns. **Flytta till …** ger de markerade en annan kategori (markera bara kostnader eller bara inkomster). **Avbryt** eller Bakåt lämnar markeringen.

## Historik
- Fliken **Historik** visar de senaste **3, 6 eller 12 månaderna** i ett diagram: inkomster, kostnader och efter räkningar som linjer, och utfallet (om du fyllt i det) som punkter. Tryck i diagrammet för att se talen för en månad.
- Under diagrammet står samma tal i en tabell – de tre senaste månaderna, resten under **Visa … månader till**. Tryck på en månad för att öppna den.

## Sparande
- Sparande är en vanlig kostnad i kategorin **Sparande**: **＋ Lägg till → Kostnad → Återkommande**, t.ex. *Buffert 2 000 kr*. Det minskar Efter räkningar och räknas i **Sparat i månaden**.

## Kreditkort
- Lägg in fakturan som en vanlig kostnad (kategorin Kreditkort). Skiljer sig fakturan en månad, ändra beloppet för just den månaden.

## Personer och kategorier
- Valfritt: lägg till personerna i hushållet under **Inställningar → Hushåll**. Varje post kan då höra till en person eller vara gemensam, och kortet visar In, Ut och Efter räkningar per person. **Delat lika** visar vad som blir kvar per person om det gemensamma delas lika.
- Kategorierna kan byta namn, läggas till och tas bort.

## Valuta och kurser
- Hemvalutan väljs under **Inställningar → Valuta** (kronor, euro, dollar, pund, norska eller danska kronor). Byter du räknas alla belopp om (Ångra finns).
- Appen har ECB:s referenskurser inbyggda. De uppdateras varje vardag när appen uppdateras – appen hämtar aldrig kurser själv.

## Papperskorg
- Poster och engångsposter du tar bort ligger i **Papperskorg** under Inställningar → Allmänt i 30 dagar och kan tas tillbaka med **Återställ**.

## Backup och flytt
- Under **Inställningar → Allmänt → Data**: tryck **Spara backup-fil** då och då. För att läsa tillbaka: **Läs in backup-fil**, kontrollera och tryck **Ersätt** (Ångra finns).
- Filen låses alltid med **din kod** (Visa, Kopiera, Ny kod). Spara koden i din lösenordshanterare – på en ny telefon behöver du den. Läser du in en fil med en annan kod frågar appen efter den koden och använder den sedan.
- Under **Fler val**: Exportera CSV och Radera all data.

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
