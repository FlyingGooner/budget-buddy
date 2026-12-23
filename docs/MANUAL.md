# Budget buddy – så använder du appen

Samma text finns i appen under **Inställningar → Allmänt → Hjälp och manual**. Skriv bara här: Hjälp i `index.html` byggs från den här filen med `node tools/build-help.mjs` (eller `tools/build-help.ps1`).

## Kom igång
- Under **Månad** finns knappen **＋ Lägg till**. Välj **Inkomst** (lön efter skatt), **Kostnad** (hyra, el, lån …), **Sparande** eller **Bara den här månaden** (en avvikelse).
- Allt läggs in en gång och gäller sedan varje månad. Appen räknar ut vad som blir kvar.

## Månad
- Överst står **Kvar från** förra månaden (t.ex. *Kvar från december* i januari): det du fyllde i, annars förra månadens efter räkningar (≈).
- **✎ Fyll i vad som blev kvar** (under stapeln): skriv in vad som fanns kvar på kontot, t.ex. den 24:e. Beloppet blir inkomsten **Kvar från förra månaden** i nästa månad. Skriv -500 om kontot var minus. Tryck på raden igen för att ändra eller ta bort.
- **Efter räkningar** under det är det som blir över efter kostnader och sparande – pengarna att leva på (mat, nöjen och annat rörligt). Varje månad är en kalendermånad (1–31). Under beloppet jämförelsen med förra månaden, och stapeln visar vart inkomsten går. Beloppen finns i korten nedanför.
- **Inkomster**, **Kostnader** och **Totalt sparat** ligger i samma kort och är hopfällda – tryck på en rad för att se den. Kostnaderna är grupperade per kategori. Under dem står **Efter räkningar** (inkomster minus kostnader, samma belopp som överst) och **Sparat i månaden** med andel av inkomsten.
- Tryck på en rad för att ändra beloppet den här månaden. Under **Mer** finns **Ändra posten (alla månader)** (namn, belopp, kategori, period), **Hoppa över den här månaden**, **Återställ till ordinarie** och **Ta bort**. **+ Lägg till i Boende** lägger till en kostnad med samma kategori, person och hur ofta.
- Byt månad med **◀ ▶** eller svep. Tryck på **Månad** i menyn för att komma tillbaka till aktuell månad.
- **＋ Lägg till** och **☰ Alla poster** ligger på en rad längst ner. **☰ Alla poster** visar alla återkommande poster, även avslutade och kommande. Posterna står med störst belopp först, både där och i Månad. Tryck på en för att ändra den.
- Under knapparna står vilken kategori som ändrats mest mot förra månaden.
- **Senaste och kommande månader** (Översikt): efter räkningar för de tre senaste månaderna överst, sedan för de tre närmaste (tryck **Visa alla 12 månader** för resten). Tryck på en månad för att öppna den.
- **Sparmål** (valfritt): öppna ett sparkonto och tryck **+ Sparmål**. Skriv ett belopp och, om du vill, en månad det ska vara klart. Under kontot visas hur långt du har kommit, när du når målet i nuvarande takt och – med datum – vad som behövs per månad för att hinna. Töm fältet för att ta bort målet.
- Tryck på en post för att ändra den. Beloppet överst gäller bara månaden du tittar på; resten ligger under **Mer**. **Ta bort** lägger posten i papperskorgen.
- Vill du avsluta en post, fyll i **Till månad**. Poster som har slutat eller inte börjat syns i de månader de gäller.
- **＋ Lägg till → Kopiera från förra månaden** (syns när förra månaden har avvikelser) lägger in förra månadens avvikelser även den här månaden. Ångra finns direkt efteråt.

## Sparande
- Sparande och sparkonto är samma sak. **＋ Lägg till → 🐷 Sparande** väljer eller skapar ett konto med **Värde**, **Från lönen / mån** och **Före lön / mån**.
- **Från lönen** är en kostnad: den står under Kostnader → Sparande och minskar Efter räkningar. **Före lön** (t.ex. aktier via jobbet) kommer aldrig in på lönekontot och påverkar inte budgeten. Båda räknas i **Sparat i månaden**.
- Värdet räknas upp med sparandet varje månad (märkt ≈). Tryck på kontot och skriv in det verkliga värdet från banken när du vill, så räknas kommande månader upp därifrån. Fonder rör sig, så det uppräknade värdet är bara en uppskattning.
- Raden **Totalt sparat** i Månad visar summan i din valuta; tryck för att se varje konto. Konton i annan valuta visar sitt eget belopp inom parentes, t.ex. (730 USD).
- Tryck på ett konto (under Totalt sparat, Kostnader → Sparande eller Alla poster) för att ändra det. Under **Fler inställningar**: namn, valuta, sparmål, Visa i Månad och Ta bort konto (det hamnar i papperskorgen). Ett dolt konto räknas fortfarande i Totalt sparat. När du sparar visas **Ångra** en stund.
- Summan och en graf över alla konton finns i **Översikt**.

## Kreditkort
- Lägg in fakturan som en vanlig kostnad (kategorin Kreditkort). Skiljer sig fakturan en månad, ändra beloppet för just den månaden.

## Översikt
- Sparkontonas summa med graf, och **Senaste och kommande månader** (se Månad).
- Kortet **Jämfört** visar månadens kostnader per kategori mot snittet de 6 månaderna före (strecket). ⚠️ = mer än 20 % och minst 100 kr över snittet. Under det: inkomster, kostnader och kvar mot samma månad i fjol.

## Personer och kategorier
- Valfritt: lägg till personerna i hushållet under **Inställningar → Hushåll**. Varje post kan då höra till en person eller vara gemensam, och kortet visar In, Ut och Efter räkningar per person. **Delat lika** visar vad som blir kvar per person om det gemensamma delas lika.
- Kategorierna kan byta namn, läggas till och tas bort.

## Valuta och kurser
- Hemvalutan väljs under **Inställningar → Valuta** (kronor, euro, dollar, pund, norska eller danska kronor). Byter du räknas alla belopp om (Ångra finns). Sparkonton behåller sin egen valuta.
- Appen har ECB:s referenskurser inbyggda. De uppdateras varje vardag när appen uppdateras – appen hämtar aldrig kurser själv. Egna kurser går att skriva in under **Valutakurser**.

## Papperskorg
- Poster, avvikelser och sparkonton du tar bort ligger i **Papperskorg** under Inställningar → Allmänt i 30 dagar och kan tas tillbaka med **Återställ**.

## Backup och flytt
- Under **Inställningar → Allmänt → Data**: tryck **Spara backup-fil** då och då. För att läsa tillbaka: **Läs in backup-fil**, kontrollera och tryck **Ersätt** (Ångra finns).
- Filen låses alltid med **din kod** (Visa, Kopiera, Ny kod). Spara koden i din lösenordshanterare – på en ny telefon behöver du den.
- Under **Fler val**: Exportera CSV, Klistra in text, Välj egen kod och Radera all data.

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
