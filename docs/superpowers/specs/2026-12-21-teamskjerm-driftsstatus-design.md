# Teamskjerm: konfigurerbare felt, visningstider, driftsstatus og ny admin

## Hvorfor

Velkomsttavla står i resepsjonen. Nå skal den også kunne stå i
kontorlandskapet som en **teamskjerm**: driftsstatus for tjenestene til et
team, metrikkene teamet trenger, og beskjeder som «Fokustid – vi ønsker ro»
på faste tider. Den skal kunne konfigureres per tavle, ikke være knyttet til
team produkt. Teamet vil se problemer **før** incident manager har lagt dem
inn på status.entur.org, for det skjer først etter at teamet har sagt fra.

Admin-siden er i dag lang og uoversiktlig. Det er vanskelig å se hva som
vises i hvilken del av skjermen (Sturle).

### Bakgrunn: sesjonen i products-spring

En tidligere sesjon (products-spring, 25.–27. november) laget to ting for team
produkt. Ingen av dem er kode som kan merges hit:

- **Looker Studio-rapporten** «Produktdata – datakvalitet»
  (`datastudio.google.com/reporting/e50f8ab6-81a7-454f-b945-cfc143fc37c1`).
  Den har én side for datakvalitet fra BigQuery og én for HTTP-trafikk fra
  Apigee. Rapporten vises i dag direkte på en høykantskjerm som er logget inn
  med Google.
- **Claude-artefakten** «Products i prod», som henter podstatus og restarter
  gjennom Kompass. Den krever innlogging i claude.ai og kan ikke vises på
  tavla.

Det som tas med hit er **Looker-sidene**, som innebygde slides. Rapporten kan
deles med lenke (Sturle), så skjermen trenger ikke være logget inn.
Driftsstatusen lages på nytt, fra helsesjekkene til appene (del 2).

## Mål

- Alle tre feltene (topp, midt, bunn) settes opp per tavle. Resepsjonen kan
  beholde velkomstbildet, og en teamskjerm kan ha driftsstatus øverst.
- Toppen og midten er **karuseller**. Samme type kan stå flere ganger der det
  gir mening, for eksempel to Looker-sider eller to tekstsider.
- Hvert element kan få **visningstider**: en periode i året, ukedager og et
  klokkeslett. Utenfor tidsrommet er elementet ikke med i rotasjonen.
- Velkomstbildets **årstider** (jul, vinter, vår, sommer, høst) får hver sin
  periode, som settes per tavle.
- **Driftsstatus** viser om teamets apper svarer på helsesjekken, så teamet
  ser at noe er nede før det står på status.entur.org. Teamet kan sette det
  opp selv, uten tilgang eller hjelp fra andre team (Sturle).
- **Bunnstripa** kan vise driftsmeldinger fra status.entur.org i stedet for
  været.
- **Admin** speiler skjermen: tre felt under hverandre, og elementene i hvert
  felt vannrett.

## Ikke-mål

- **Ingen egen stillemodus.** Det blir ingen spesiallogikk som tar over
  skjermen (Sturle). Fokustid er en vanlig tekstside med visningstider, og den
  roterer som alle andre elementer.
- **Ingen egne metrikk-grafer i Linje** fra Apigee eller BigQuery. De krever
  innlogging og en backend som leser data. Metrikker kommer som innebygde
  Looker Studio-sider.
- **Ingen visning av Claude-artefakter.**
- **Ingen varsler fra Grafana, PagerDuty eller Cloud Monitoring** i denne
  omgangen. Alle krever nøkler eller tilgang fra andre team (se
  «Fremgangsmåter»).
- **Ingen backend.** Alt tavla henter, hentes fra nettleseren på skjermen.
- **Ingen omorganisering** av velkomstbildets innhold: logo, landskap, dyr,
  hilsen og åpningstider beholdes. (Unntak fra 22.12.: logoen har fått fast
  plass og størrelse, se del 2.)

## Anti-mål

Dette ville vært feil selv om det teknisk virker:

- **En tavle i resepsjonen ser annerledes ut etter oppgraderingen**, uten at
  noen har endret den. Gamle dokumenter skal gi nøyaktig samme skjerm. (Unntak
  fra 22.12.: logoen, se del 2.)
- **En skjerm som ikke er lastet på nytt, svartner eller mister moduler** fordi
  noen lagret i ny admin. Kiosken laster seg aldri på nytt av seg selv (README),
  så gammel kode kan leve i uker.
- **Driftsstatus som viser grønt fordi den ikke vet noe.** Har tavla ikke fått
  svar, skal den si det, ikke vise «alt i orden».
- **Driftsstatus som blinker rødt** av én enkelt timeout.
- **Admin som fortsatt krever at man leser hele siden** for å forstå hva som er
  på skjermen.

## Begrensninger

- **Ingen pålogging på kiosken.** Alt den leser fra Firestore er offentlig
  lesbart (`boards`, `alerts`), også adressene til helsesjekkene.
- **Høykant på Samsung (Sturle).** Skjermen i kontorlandskapet er en
  Samsung på høykant, som den i resepsjonen: Tizen 6.5 med Chromium 85 (spec
  2026-12-14). Koden for tavla må virke der. Høykant er hovedformatet.
  Oppsettet skal også tåle en liggende skjerm uten å gå i stykker (Sturle:
  «kanskje støtte responsive»). Et eget, finpusset liggende oppsett er ikke
  med.
- **Firestore-reglene kan ikke iterere** over lister. Lister med elementer
  valideres bare på grovformen. Det er normaliseringen i
  `src/boards/boardConfig.js` som beskytter kiosken.
- **Hosting:** Firebase Hosting i `ent-tavleber-prd`, uten backend. Det
  holder vi på.
- **Uten hjelp fra andre team (Sturle).** Teamene kan ikke lage
  Grafana-webhooks. PagerDuty-tjenestene styres fra manifester i
  `entur/so-incident-management`, som ikke har webhooks. Manifestene i
  `tf-gcp-apps` gir bare roller i eget prosjekt.
- **Visningstider regnes i norsk tid** fra nettverksklokka (`networkNow`,
  `osloDateParts`), ikke fra klokka på skjermen.

## Fremgangsmåter

### Driftsstatus: hvor kommer den fra

| | Fremgangsmåte | Fordeler | Ulemper |
|---|---|---|---|
| | Fremgangsmåte | Fordeler | Ulemper |
|---|---|---|---|
| **Helsesjekker (valgt)** | Tavla spør `/actuator/health` (eller tilsvarende) til hver app direkte fra nettleseren. | Ingen backend, ingen nøkler, ingen andre team. Oppdager at en app eller databasen er nede med en gang. | Ser ikke økt feilrate mens appen svarer «UP». Krever en offentlig helsesjekk med CORS. |
| Grafana-webhook | Grafana sender varsler til en funksjon som lagrer dem for tavla. | Viser det vakta ser. | Teamene kan ikke lage webhooks i Grafana (Sturle). Valgt først, så forkastet. |
| PagerDuty | En funksjon spør PagerDuty etter åpne hendelser. | Det vakta blir varslet om, i samme øyeblikk. | Krever en API-nøkkel fra PagerDuty-administratorene og en backend. |
| Grafana-API | En funksjon spør Grafana etter aktive varsler. | Får også med varsler på lavt nivå. | Krever en token for en tjenestekonto fra plattform. |
| Cloud Monitoring | En funksjon spør GCP om podder og uptime. | Ingen oppsett i Grafana. | Krever IAM i hvert teamprosjekt, som manifestene ikke kan gi. Ser ikke appmetrikkene. |
| status.entur.org | Tavla leser Statuspage. | Åpent API (CORS `*`). | Oppdateres for hånd og kommer for sent. Brukes i bunnstripa (del 4). |

Sturle valgte helsesjekker etter å ha bedt om det som går uten andre team.

### Admin-oppsett

Det ble vist to skisser (`.superpowers/brainstorm/…/admin-layout.html`). Begge
har feltene under hverandre og elementene vannrett:

- **A (valgt):** skjemaet for et element åpner seg under raden. Til venstre
  står et lite kart over skjermen.
- **B:** skjemaet vises i et fast panel til høyre.

Sturle valgte A. Det plasserer skjemaet nær kortet, og skjemaene for vær,
avganger og julekalender er for brede til et smalt panel.

### Elementmodellen (mitt valg)

Feltene får nye lister med elementer, der hvert element har id, type,
innstillinger og visningstider. Normaliseringen leser de nye listene hvis de
finnes, og bygger dem ellers fra de gamle feltene. Ved lagring skrives
**både** ny og gammel form, så kiosker med gammel kode fortsatt viser det de
kan (se «Overgang»).

Alternativene var:

- **Å utvide dagens lister på stedet.** Det ville endret betydningen av
  `carousel` for kiosker med gammel kode, som bare tar den første av hver type.
- **En undersamling per element.** Det gir flere lesninger og abonnementer på
  kiosken, og reglene ville måttet slå opp på tvers av dokumenter. Uten en
  gevinst er det ikke verdt det.

## Leveranser og rekkefølge

Fire deler, hver med sin PR, i denne rekkefølgen (avtalt med Sturle). Del 3
og 4 kan gå i samme PR.

**Før del 1: én liten test på selve skjermen.** Lag en testside, som
`/videotest.html`, med én innebygd Looker-side (delt med lenke) og ett kall
til `https://api.entur.io/products/actuator/health`. Åpne den på
Samsung-skjermen. Den svarer på om Looker Studio virker i Chromium 85, og om
skjermen når helsesjekken fra kontornettet. Virker ikke Looker, faller del 3
bort. Det skal være kjent før mye er bygget.

1. Ny skjermmodell med visningstider, toppkarusell, tekstside og årstider med
   egne perioder, og ny admin.
2. Driftsstatus fra helsesjekker.
3. Looker Studio-sider som elementer i midten.
4. Driftsmeldinger fra status.entur.org i bunnstripa.

---

## Del 1: Skjermmodell, visningstider og admin

### Felt og elementtyper

| Felt | Visning | Elementtyper | Flere av samme type? |
|---|---|---|---|
| Toppen | karusell | `welcome` (velkomstbildet), `text`, `status` (del 2) | `text`: ja. `welcome` og `status`: én hver |
| Midten | karusell | `weather`, `floorplan`, `departures`, `advent`, `text`, `looker` (del 3) | `text` og `looker`: ja. De andre: én hver |
| Bunnstripa | ett element | `weather`, `statuspage` (del 4) | — |

Grunnen til at bare noen typer kan stå flere ganger:

- `weather` og `departures` har én polling i `App`.
- `advent` har én fasit per tavle og dato.
- `floorplan` har bare én plantegning.

Regelen fra i dag gjelder fortsatt: været står ett sted. Står det i
bunnstripa, tilbys det ikke i midten, og normaliseringen lar bunnstripa vinne.

Hvert felt har høyst 12 elementer (mitt valg). Reglene har i dag en grense på
5 for `carousel` og `bottom`.

### Elementet

```js
{
  id: 'k3f9…',          // stabil, generert i admin; nøkkel i React og admin
  type: 'text',
  schedule: {           // valgfri; mangler = alltid
    period: { from: '12-01', to: '02-28' },   // MM-DD, gjentas hvert år; kan gå over nyttår
    days: [3, 4],       // 1 = mandag … 7 = søndag; tom/mangler = alle dager
    time: { from: '12:00', to: '14:00' },     // HH:MM; fra < til; mangler = hele døgnet
  },
  // typens egne felt, f.eks. for text:
  title: 'Fokustid',
  body: 'Vi ønsker ro på kontoret mellom 12 og 14.',
}
```

**Visningstider:**

- Et element vises når alle delene som er satt, stemmer. Perioden er
  inklusiv i begge ender. Klokkeslettet gjelder fra og med `from` og til
  `to`, men ikke med `to`.
- Et klokkeslett over midnatt støttes ikke, og admin avviser det.
- Logikken ligger i en ren modul, `src/boards/schedule.js`, med tester. Det
  gjelder også nyttårsskiftet, skuddår (`02-29`) og sommertid.
- Tavla regner ut hva som er aktivt hvert 30. sekund, i samme takt som
  varslene. Karusellen får bare de aktive elementene.
- Er ingen elementer i et felt aktive, faller feltet bort, som en tom karusell
  gjør i dag.

### Tekstsiden (`text`)

- **Felter:**
  - tittel, maks 60 tegn, påkrevd
  - tekst, maks 280 tegn, valgfri
  - illustrasjon, valgfri (Sturle). Den velges fra **hele
    illustrasjonsbiblioteket i Linje**, ikke bare dyrene (Sturle). Det er
    ingen fri opplasting.
- **Illustrasjonene** hentes fra `entur/design-system`
  (`apps/documentation/src/downloads/illustrations/`, rundt 100 i 13
  kategorier: Animals, Travellers, Scenario, Objects, Utviklingsprinsipper,
  Transport, Devices, Staff, Travel, Hands, Concepts, Landscape og Front page).
  - Et synkeskript, `scripts/sync-illustrations.mjs`, kopierer dem til
    `public/linje/` etter samme mønster som plantegningen
    (`scripts/sync-floorplan.mjs` og den ukentlige workflowen).
  - Skriptet lager også en katalog, `src/illustrations/catalog.json`, med
    id, kategori, navn og fil. Der en kontrastvariant for mørk bakgrunn
    finnes, tas den med.
  - Normaliseringen godtar bare id-er fra katalogen. En illustrasjon som
    forsvinner fra Linje, faller da bort i stedet for å gi et ødelagt bilde.
  - Dyrene i velkomstbildet leses fra den samme mappen. Filene som ligger der
    i dag, må fortsatt finnes etter synken.
  - I admin vises illustrasjonene som miniatyrer, gruppert etter kategori,
    med et søkefelt og et valg «Ingen». Miniatyrene lastes først når
    velgeren åpnes.
- **Utseende:**
  - stor tittel og tekst på feltets flate, i samme typografi som tavla ellers
  - illustrasjonen ved siden av teksten eller over den, alt etter hvor mye
    plass feltet har
- Siden kan stå både i toppen og i midten.

### Velkomstbildet som element (`welcome`)

Innholdet som i dag ligger i `middle` (`greeting`, `openingHours`) og
`staffImage`, flyttes inn i elementet:

```js
{
  id, type: 'welcome', schedule,
  greeting: 'auto' | '<fast tekst>' | null,   // null = ingen hilsen
  openingHours: [ …7 dager… ] | null,
  showAnimal: true,
  seasons: {
    christmas: { from: '12-01', to: '12-31' },
    winter:    { from: '01-01', to: '02-28' },
    spring:    { from: '03-01', to: '05-31' },
    summer:    { from: '06-01', to: '08-31' },
    autumn:    { from: '09-01', to: '11-30' },
  },
}
```

- **Årstider:** Hver årstid har en periode i samme form som `schedule.period`.
  - Jul vinner over de andre når periodene overlapper.
  - Jul er hele julebildet hele perioden, slik desember er i dag:
    vinterlandskap, snø, snømann, julelys, stjerne og julehilsen. Det
    gjelder også når perioden starter i november. Det er ikke høstlandskapet
    med pynt på (mitt valg). API-et som erstatter `seasonAt` og
    `isChristmasSeason`, gir derfor én scene: `christmas`, `winter`,
    `spring`, `summer` eller `autumn`.
  - Ellers vinner den første som treffer, i rekkefølgen over.
  - Er det en dato ingen periode dekker, brukes dagens meteorologiske årstid.
  - Standardverdiene gir nøyaktig dagens skjerm. (Unntak fra 22.12.: logoen,
    se del 2.)
- **Julehilsen og julelys** følger jul-perioden til tavla, ikke desember.
  `isChristmasSeason` og `greetingAt` må derfor få periodene som argument.
- **Overskriften** «Velkommen til Entur `<stedsnavn>`» hører til
  velkomstbildet. `placeName` blir liggende på tavla.

### Varsler (meldinger)

Varslene står i dag inne i velkomstbildet (`AlertBanner` i
`WelcomeScene.jsx`). Nå kan toppen vise noe annet. Derfor flyttes varslene ut
og legges **øverst i toppfeltet, over det elementet som vises**, så de står
uansett hvilket element som er aktivt. Har tavla ingen elementer i toppen,
står varslene øverst på skjermen. På en tavle med bare velkomstbildet skal
det se ut som i dag. (Unntak fra 22.12.: logoen, se del 2.)

### Høyden på toppfeltet

Feltet skal ikke endre høyde når sliden bytter. Har toppen bare ett aktivt
element, og det er velkomstbildet, gjelder dagens regel (`sceneHeight`). Ellers
får feltet en fast høyde, som byggeren bestemmer og måler på høykant. Det
samme gjelder flaten bak tekst og status i toppen.

Over et midtfelt er høyden 42vh. Den vokser med 6vh per synlig melding utover
den første, høyst 54vh, så meldingene ikke fortrenger driftsstatusen (22.12.).

### Flater (farger)

- Toppen får sin egen flate, `topSurface`, som allerede finnes i modellen.
  Den brukes av tekstsiden og driftsstatusen. Velkomstbildet har fortsatt sin
  egen himmel.
- Midten og bunnstripa beholder `carouselSurface` og `bottomSurface`.

### Overgang og bakoverkompatibilitet

- **Lesing:** `normalizeBoardConfig` leser `screen.top`, `screen.middle` og
  `screen.bottom` når `screen` finnes. Ellers bygges de fra de gamle feltene:
  - `middle`, `staffImage` og `placeName` blir ett `welcome`-element i
    toppen, med standard årstider.
  - `carousel` blir til midten.
  - `bottom` blir til bunnstripa.
- **Skriving:** `toFirestoreBoard` skriver `screen` **og** de gamle feltene,
  avledet fra den nye modellen:
  - `top.kind` (som reglene krever)
  - `middle` fra velkomstelementet
  - `carousel`, med den første av hver gammel type i midten
  - `bottom`
  - `staffImage`

  En skjerm med gammel kode viser da det nærmeste den kan. Den gamle skrivingen
  kan fjernes når alle skjermer er lastet på nytt. Det er ikke en del av denne
  leveransen.
- **Regler:** `isValidBoard` får grovvalidering av `screen`:
  - det er et map
  - `top`, `middle` og `bottom` er lister med høyst 12, 12 og 1 elementer

  Grensen for de gamle listene (`carousel` ≤ 5) beholdes, og dobbeltskrivingen
  må holde seg innenfor den. Det er fire gamle typer, så det går.
- **Tester:** `firestore.rules.spec.mjs` utvides for `screen`.
  `boardConfig.test.mjs` får tester for lesing i begge retninger, og for at et
  gammelt dokument gir samme skjerm.

### Admin

Mål: man skal kunne se hva som vises hvor, uten å lese hele siden.

- **Faner** øverst på tavlesiden: «Skjermen» (standard), «Meldinger»,
  «Tilgang» og «Innstillinger».
  - Under «Innstillinger» står navn, stedsnavn og «Slett tavla».
  - Julekalenderens poengliste står under «Skjermen», i kortet for
    julekalenderen.
- **Skjermen** viser tre seksjoner under hverandre, som skjermen: Toppen,
  Midten og Bunnstripa.
  - Hver seksjon har en kort hjelpetekst, for eksempel «Karusell · 4 elementer,
    3 vises nå», og en fargevelger for flaten.
  - **Elementene står som kort vannrett** og kan blas sideveis. Det siste
    kortet er alltid «+ Legg til». Hvert kort viser:
    - typen
    - det viktigste innholdet: stoppested, tittel, Looker-sidens navn
      eller årstiden nå
    - visningstiden i kortform, for eksempel «Ons, tor 12–14» eller «Alltid»
    - en prikk som er grønn når elementet vises nå, og grå når det ikke gjør
      det
  - **Trykker man på et kort**, åpner skjemaet seg under raden (skisse A).
    Skjemaet har typens felt, visningstider og «Fjern element».
  - Kortene kan **flyttes til venstre og høyre** med to knapper. Rekkefølgen er
    rekkefølgen på skjermen (mitt valg; i dag bestemmer katalogen den).
  - «+ Legg til» viser bare typene som kan legges til i feltet. Typer som bare
    kan stå én gang og allerede står der, er ikke med.
- **Kart over skjermen** står til venstre (`position: sticky`). Det er tre
  felt i omtrent riktig forhold, og feltet man redigerer er markert. Trykker
  man på et felt i kartet, blar siden dit. På smal skjerm faller kartet bort.
- **Visningstider i skjemaet:**
  - sju ukedagsbrikker
  - fra- og til-klokkeslett
  - en valgfri periode (dag og måned fra–til)
  - en lenke «Alltid» som tømmer alt
- **Årstider:** Kortet for velkomstbildet har en tabell med fem rader, én per
  årstid, hver med periode. Knappen «Tilbakestill» gir standardverdiene.
- **Lagring:** én «Lagre»-knapp, som står fast nederst i vinduet når skjemaet
  har ulagrede endringer. Den eier draften som i dag (`BoardConfigForm`).
- Seksjonene, kortene og skjemaene er komponenter i `src/admin/`. Logikken for
  draften (legg til, fjern, flytt, valider, til og fra config) ligger utenfor
  `.jsx` i `src/boards/boardDraft.js` og er testet, som i dag.
- Tekstene i admin skal være på norsk og følge tonen i dagens admin.

---

## Del 2: Fast logo og driftsstatus fra helsesjekker (`status`)

### Entur-logoen står alltid i toppen

Sturle, 22.12.: Entur-logoen skal alltid være der, uansett om det er
velkomstsiden eller en tekstside som vises. I del 1 var den bare en del av
velkomstbildet.

Slik løses det (mine valg):

- Logoen står øverst på **alle** sider i toppfeltet: velkomstbildet,
  tekstsider og driftsstatus.
- Den står på **nøyaktig de samme pikslene uansett hva toppen viser** (Sturle,
  22.12.: «samme plassering og dimensjon uavhengig av hvilket vindu som vises
  øverst»): velkomstbildet alene, en karusell, én side alene eller en tom topp,
  med og uten midtfelt, bunnstripe og meldinger. Da står den i ro både når
  karusellen bytter, og når en visningstid begynner eller slutter.
- Logoområdet er 9.2vh øverst, og bildefila fyller 75 % av høyden. Med 85 % kom
  ordmerket borti gløden rundt julelysene i velkomstbildet.
- Progress-baren i toppkarusellen ligger over innholdet, så den ikke skyver
  logoen ned.
- Den er hvit og korall på mørke flater (`logo.svg`), og mørkeblå og korall på
  lyse (`logo-on-light.svg`).
- Meldingene står rett under logoen, som i velkomstbildet.
- Har ingen elementer i toppen visningstid nå, står logoen (og eventuelle
  meldinger) i en smal stripe på `topSurface`.
- Tekstsider i midten har ingen logo. Den står allerede i toppen.
- På en tavle med bare velkomstbildet er logoen mindre og høyere oppe enn før.
  Alt annet i bildet står der det sto.

### Driftsstatus

Tavla spør selv **helsesjekkene** til teamets apper, direkte fra nettleseren.
Det trengs ingen backend, ingen nøkler og ingen hjelp fra andre team.

Bakgrunn (undersøkt 21.12.): `https://api.entur.io/products/actuator/health`
svarer uten innlogging, med CORS `*`, og har formen Spring Actuator bruker:
`{ "status": "UP", "components": { "db": { "status": "UP" }, … } }`.

### Elementet

```js
{
  id, type: 'status', schedule,
  title: 'Team produkt – drift',       // valgfri, maks 60 tegn
  checks: [                            // 1–10
    { id, name: 'products-API', url: 'https://api.entur.io/products/actuator/health' },
  ],
}
```

- `url` må være `https://`. Normaliseringen dropper sjekker uten gyldig
  adresse, og elementet faller bort hvis ingen sjekker er igjen.
- Elementet står i toppen. Det kan bare være ett på tavla.
- Navnet på en sjekk er maks 40 tegn, og adressen maks 300.
- Tavle-dokumentet er offentlig lesbart, og det er adressene også. En adresse
  med brukernavn eller passord i avvises.

### Henting

- Pollingen ligger i `App`, som står montert hele tiden, i samme mønster som
  været og avgangene. Den kjører **hvert 60. sekund** med en timeout på
  10 sekunder (`AbortController`). Den hentes bare for elementer som er
  aktive nå. Avhengigheten er adressene som streng, ikke modulobjektet, så en
  lagring i admin ikke starter pollingen på nytt.
- Logikken er en ren, testet modul, `src/health/healthCheck.js`:

  | Svar | Status |
  |---|---|
  | HTTP 2xx, og JSON med `status: "UP"`, eller et svar uten `status` | Oppe |
  | HTTP 503, eller JSON med `status` `DOWN` / `OUT_OF_SERVICE` | Nede |
  | HTTP 2xx med `status` `UNKNOWN`, eller annen 4xx/5xx | Ukjent |
  | Nettverksfeil, timeout eller CORS-feil | Får ikke svar |

- **Dempet:** En sjekk blir først «Nede», «Får ikke svar» eller «Ukjent» etter
  **to feil på rad**. En enkelt timeout skal ikke gi rødt på skjermen. Den blir
  «Oppe» igjen ved første gode svar. (At «Ukjent» også dempes, er mitt valg:
  en enkelt 502 er like tilfeldig som en timeout.)
- Kallet sendes uten egne headere og uten informasjonskapsler. Egne headere
  ville krevd at hver app tillot dem i CORS.
- **Komponenter:** Er sjekken nede og svaret har `components`, vises navnene
  på komponentene som ikke er `UP`, for eksempel «db». Ingen andre detaljer
  fra svaret vises eller lagres. Helsesjekken kan bli stengt for detaljer, og
  da virker det fortsatt.
- Ingenting lagres i Firestore. Status finnes bare i nettleseren på skjermen.

### På skjermen

- **Alt oppe:** stor grønn hake og «Alt i orden», en rad per tjeneste med
  grønn prikk, og «Sjekket kl. 14:02» i liten tekst.
- **Noe nede:** rød tilstand øverst med «1 av 3 tjenester er nede». De nede
  står først, med navnet, «nede siden kl. 13:47» og komponentene som feiler.
- **Får ikke svar:** gul, «får ikke svar siden kl. …». Det er ikke det samme
  som nede: det kan like gjerne være nettet på kontoret.
- **Før første svar:** nøytral «Sjekker …», aldri grønt.
- Fargene er Linje-tokens (`@entur/tokens`). Rødt på dyp rød og grønt på mint
  kan ikke få nok kontrast, så fargen står alltid i et rundt merke med ring i
  tekstfargen og et eget symbol, og statusen står også med ord. Symbolet mot
  merket kontrasttestes.
- Elementet **roterer som alle andre**, også når noe er nede. Det får ingen
  spesiallogikk (mitt valg, i tråd med Sturles «generisk»). Vil et team at
  driftsstatus alltid skal stå, setter de den som eneste element i toppen.

### Admin

- **Felter:** tittel og en liste med sjekker. Hver sjekk har navn og adresse,
  og kan legges til, fjernes og flyttes.
- **Knappen «Test»** ved hver sjekk spør adressen fra admin-nettleseren med
  samme logikk som skjermen. Den viser resultatet: Oppe, Nede, eller «Svarer
  ikke til nettlesere (CORS eller nett)». Da ser man med en gang om adressen
  kan brukes. Det gir ikke garanti for skjermen, fordi den står på et annet
  nett.
- **Hjelpetekst:**
  - Adressen må kunne leses fra en nettleser uten innlogging (CORS).
  - Spring Boot-apper bak Apigee har ofte `/actuator/health`.
  - Det holder at `status` er med. Detaljer er ikke nødvendig.

### Admin-faner fra før del 2

En fane med koden fra del 1 kjenner ikke `status`. Den dropper elementet når
den leser tavla, og ville slettet det ved neste lagring. Et vanlig
versjonsfelt i `screen` hjelper ikke: lagring med `merge` slår sammen nøstede
felt, så feltet ville stått igjen etter en gammel lagring.

Versjonen legges derfor i `screen.rev`, som alle lagringer skriver på nytt:
`2-ab12cd34`. Del 1 skriver `ab12cd34`, som regnes som versjon 1. Reglene
avviser en lagring med lavere versjon enn den som ligger der. Fanen får da
meldingen om å laste siden på nytt, som er det riktige rådet.

### Hva dette ikke dekker

En økt feilrate mens appen fortsatt svarer «UP», kø eller lag i Kafka, og
apper uten offentlig helsesjekk (for eksempel kafka-connect). Trafikksiden i
Looker-rapporten (del 3) dekker deler av det første. Varsler fra Grafana eller
PagerDuty kan legges til senere som en egen kilde i det samme elementet, hvis
plattform og kvalitet gir tilgang. Det hører ikke med her.

---

## Del 3: Looker Studio-sider i midten (`looker`)

- **Felter:**
  - navn, maks 60 tegn, vises bare i admin
  - adressen til en Looker Studio-rapport eller -side
- **Adressen:**
  - Admin godtar `https://lookerstudio.google.com/reporting/<id>[/page/<side>]`
    og `datastudio.google.com`, og gjør den om til innbyggingsadressen
    `https://datastudio.google.com/embed/reporting/<id>/page/<side>`. (Google
    sender nå `lookerstudio` videre til `datastudio`, 23.12.)
  - Andre adresser avvises.
  - Normaliseringen gjør den samme sjekken. Tavla bygger aldri inn en vilkårlig
    adresse.
- **På skjermen:** en `iframe` som fyller sliden.
  - Iframene **blir stående montert** og skjules når sliden ikke er aktiv
    (`visibility`/`display`). Ellers laster rapporten på nytt for hver runde,
    og det tar flere sekunder.
  - Karusellen må støtte dette. I dag rendrer den bare den aktive sliden.
  - En innebygd rapport henter ikke nye tall av seg selv. Rammen lastes derfor
    på nytt i det den skjules, hvis den er eldre enn 30 minutter, og når nettet
    kommer tilbake (mitt valg, 23.12.).
- **Hjelpetekst i admin:**
  - Rapporten må ha innbygging slått på (Fil → Bygg inn rapport).
  - Rapporten må være delt med «alle som har lenken». Skjermen er ikke logget
    inn (Sturle: rapporten kan deles med lenke).
  - Alle som finner tavle-dokumentet kan da også åpne rapporten, så den må
    ikke inneholde noe som ikke tåler det.
  - Visningsmodusen «Tilpass til bredde» passer best.
- **Risiko:** Looker Studio må virke i Chromium 85 på Samsung-skjermen. Det
  er testen før del 1 som avgjør det.

## Del 4: Driftsmeldinger i bunnstripa (`statuspage`)

- **Kilde:** `https://status.entur.org/api/v2/summary.json`, Atlassian
  Statuspage. CORS `*`, ingen nøkkel.
  - Tavla henter hvert 60. sekund. Pollingen ligger i `App`, som for været.
  - Svaret har `components`, `incidents`, `scheduled_maintenances` og
    `status`.
- **Felter i admin:** én eller flere komponenter, valgt fra lista over
  komponenter. Admin henter lista fra API-et og grupperer den etter
  `group_id`, for eksempel Sales → Offers API. Det lagres id og navn.
- **På skjermen:** en stripe i samme høyde som værstripa.
  - Er det pågående hendelser eller vedlikehold som gjelder de valgte
    komponentene, vises de med navn og status, og det verste står først.
  - Planlagt vedlikehold de neste 24 timene vises med starttid.
  - Står en valgt komponent som noe annet enn «operational» uten at det finnes
    en melding om den, vises komponenten (mitt valg, 23.12.).
  - Er det ingenting, står det «Ingen driftsmeldinger for <komponentene>»
    med en grønn prikk.
  - Har tavla ikke fått svar på 10 minutter, står det «Får ikke kontakt med
    status.entur.org».

---

## Avgjort av Sturle

- Entur-logoen står alltid i toppen, uansett hvilken side som vises, og med
  samme plassering og dimensjon (22.12.).
- Toppen kan konfigureres og være en karusell. Velkomstbildet og
  driftsstatusen er elementer i den.
- Elementer i karusellen har visningstider. Eksempelet er en side som bare
  vises onsdag og torsdag 12–14.
- Det blir ingen egen stillemodus. Det er generisk: en karusell med
  visningstider.
- Driftsstatusen kommer fra helsesjekkene til appene, ikke fra
  status.entur.org. Grafana-webhook ble valgt først, men teamene kan ikke lage
  webhooks. Løsningen skal gå uten tilgang eller hjelp fra andre team.
- Skjermen i kontorlandskapet er en Samsung på høykant. Et liggende oppsett
  kan gjerne tåles, men er ikke hovedmålet.
- Looker-rapporten kan deles med lenke.
- Årstidene (jul, vinter, vår, sommer, høst) får egne perioder per tavle.
- Midten kan ha flere komponenter for ulike metrikker.
- Bunnstripa kan vise driftsmeldinger fra status.entur.org i stedet for
  været.
- Tekstsiden kan ha en illustrasjon fra Linje, så den blir litt koselig.
  Hele biblioteket skal være tilgjengelig, ikke bare dyrene.
- Admin har de tre delene under hverandre og elementene vannrett, og man kan
  bla, legge til og fjerne. Redigering skjer under raden (skisse A).
- Leveransen deles i fire, i rekkefølgen over.

## Mine valg (kan overprøves)

- **Elementmodellen:** nye lister under `screen`, med dobbeltskriving til de
  gamle feltene i en overgangsperiode.
- **Hvilke typer som kan stå flere ganger,** og maks 12 elementer per felt.
- **Tekstsiden:** illustrasjonene synkes med et skript og en katalog, som
  plantegningen, i stedet for å legges inn for hånd.
- **Varslene** står øverst i toppfeltet, over hvilket som helst element.
- **Jul vinner** over overlappende årstider, og datoer uten treff faller
  tilbake til meteorologisk årstid.
- **Rekkefølgen** i en karusell bestemmes i admin, med knapper for venstre og
  høyre.
- **Faner** i admin: Skjermen, Meldinger, Tilgang og Innstillinger.
- **Driftsstatus:**
  - Den henter hvert 60. sekund, med 10 sekunders timeout.
  - Den blir rød eller gul først etter to feil på rad.
  - «Får ikke svar» er gul og skilt fra «nede».
  - Før første svar vises den nøytralt, aldri grønt.
  - Bare `status` og navnene på komponenter som feiler brukes fra svaret.
  - Den roterer som alle andre elementer.
- **Looker-iframer** blir stående montert, og bare Looker-adresser godtas.

## Overlatt til byggeren

- Høyden på toppfeltet når det ikke bare har velkomstbildet, målt på høykant.
- Utseendet på tekstsiden, driftsstatusen og driftsmeldingsstripa, innenfor
  Linje og kontrastkravene.
- Hvordan oppsettet tåler en liggende skjerm uten å gå i stykker.
- Hvordan karusellen holder Looker-iframer montert uten å endre oppførselen
  for de andre slidene.
- Navn på komponenter og filer, og hvordan PR-ene deles opp internt.
