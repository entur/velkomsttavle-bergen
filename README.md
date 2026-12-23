# Velkomsttavle Bergen

Fullskjerms informasjonstavle for Entur-kontoret i Bergen. Kjører på skjermer i
resepsjonen og kontorlandskapet og viser en velkomsthilsen, værmelding, et kart
over kontoret, tekstsider og andre elementer — eller en teamskjerm satt sammen
av de samme elementene.

## Hva tavla viser

Hva som står på en tavle bestemmes av et dokument i Firestore-collectionen
`boards`, ikke av koden. Skjermen peker på `/t/<tavle-id>`, appen abonnerer på
dokumentet, og en endring i admin slår ut på skjermen innen sekunder uten at
noen laster siden på nytt.

### Skjermmodellen: tre felt med elementer

Skjermen er tre felt ovenfra og ned, og hvert felt er en liste med
**elementer** under `screen` i dokumentet:

| Felt | Elementer | Høyst |
|---|---|---|
| `screen.top` — toppen | `welcome` (velkomstbildet), `text` (tekstside) og `status` (driftsstatus) | 12 |
| `screen.middle` — midten | `weather`, `floorplan`, `departures`, `advent`, `looker` (Looker-side) og `text` | 12 |
| `screen.bottom` — bunnstripa | `weather` i en kompakt visning, eller `statuspage` (driftsmeldinger) | 1 |

Hvert element har en `id`, en `type`, typens egne felt og en valgfri
**visningstid** (`schedule`, se [Visningstider](#visningstider)). Rekkefølgen i
lista er rekkefølgen på skjermen. Tekstsiden og Looker-siden kan stå flere ganger; av
`welcome`, `status`, `weather`, `floorplan`, `departures` og `advent` kan det
være én hver. Været står ett sted: står det både i midten og i stripa, vinner
stripa.

Et felt med flere elementer er en **karusell** som bytter hvert 30. sekund. Et
felt uten elementer som skal vises nå, faller bort, og de andre får plassen.

**Entur-logoen står alltid øverst i toppen**, på de samme pikslene uansett hva
feltet viser (`TopLogo.jsx`, med målene i `topLogoSize.js`). Den står derfor i
ro både når karusellen bytter, og når en visningstid begynner eller slutter.
Den er hvit og korall på mørke flater (`logo.svg`), og
mørkeblå og korall på lyse (`logo-on-light.svg`). Tekstsider i midten har ingen
logo. Toppen har tre former:

- **Bare velkomstbildet:** bildet tegnes i full størrelse, med varslene inne i
  bildet.
- **Alt annet:** en karusell, også når det bare er én tekstside eller
  driftsstatus (da uten progress-bar). Er det et midtfelt under, har toppen fast
  høyde (`topFieldHeight.js`), så feltet ikke hopper når sliden bytter: 44vh, og
  6vh mer for hvert varsel utover det første, høyst 56vh. Velkomstbildet tegnes
  da **kompakt**: landskapet og dyret krympes, mens logoen og teksten beholder
  størrelsen. Uten midtfelt fyller toppen resten av skjermen. Progress-baren
  ligger over innholdet, så den ikke skyver ned logoen.
- **Ingen elementer som skal vises nå:** logoen og varslene i en smal stripe på
  `topSurface`. Uten midtfelt fyller stripa resten av skjermen.

**Varsler** står alltid under logoen i toppen: inne i velkomstbildet, over
tekstsiden og driftsstatusen, eller i stripa når toppen er tom.

Ukjente elementtyper hoppes over, så en skjerm som ikke er lastet på nytt
svartner ikke av at noen legger til en type den ikke kjenner.

### Gamle tavler og dobbeltskriving

Tavler lagret før skjermmodellen har bare de gamle feltene: `middle` (hilsen og
åpningstider), `staffImage`, `carousel` og `bottom`. Har dokumentet ingen
`screen`, bygges skjermen fra de gamle feltene (`legacyScreen` i
[`src/boards/boardConfig.js`](src/boards/boardConfig.js)), og tavla ser ut
som før, bortsett fra at logoen har fått sin faste plass øverst.

Ny admin lagrer `screen` **og** de gamle feltene, avledet fra `screen`
(`legacyFieldsFrom`). Kiosken laster seg aldri på nytt av seg selv, så skjermer
med gammel kode leser de gamle feltene i ukevis. De får det nærmeste de kan
vise: velkomstbildet fra det første `welcome`-elementet, og den første av hver
gammel type i karusellen og stripa. Tekstsider, driftsstatus, Looker-sider,
driftsmeldinger og visningstider forstår ikke gammel kode. **Dobbeltskrivingen skal stå til alle skjermene er
lastet på nytt**; først da kan de gamle feltene fjernes.

### Flater

Toppen, midten og stripa velger hver sin **flate** fra en lukket liste med ti
navngitte farger (`topSurface`, `carouselSurface` og `bottomSurface`) — ikke
en fri fargevelger, slik at kontrasten kan måles for alle ti på én gang.
`topSurface` er flaten bak alt i toppen unntatt velkomstbildet, som har sin egen
himmel. Flaten gjelder hele feltet, ikke enkeltslides — et felt som skifter
bakgrunn mellom slides er en feil, ikke et design. Tabellen ligger i
[`src/boards/surfaces.js`](src/boards/surfaces.js), som har en test som
kontrastmåler seg selv. `middleSurface` lagres fortsatt, men ingenting leser
den.

Feltet `theme` (`dark`/`light`) styrte tidligere toppen og midten samlet, og
`carouselTheme` styrte karusellen på samme vis. Begge er utgått til fordel for
`topSurface`/`middleSurface`/`carouselSurface`, men koden leser dem fortsatt
som fallback (se `bandSurfaceFrom` og `carouselSurfaceFrom` i
[`src/boards/boardConfig.js`](src/boards/boardConfig.js)) — et gammelt
dokument skal se identisk ut helt til det lagres på nytt. Lagringen bruker
`merge: true`, så et gammelt `theme`-felt blir liggende i dokumentet selv etter
en lagring fra det nye skjemaet; det er utgått, ikke lest, men fjernes ikke av
seg selv.

Elementkatalogen ligger i [`src/boards/boardConfig.js`](src/boards/boardConfig.js).
Der ligger også normaliseringen som gjør et dokument om til noe kiosken trygt
kan rendre — Firestore-reglene kan ikke iterere over en liste og validerer bare
grovformen av `screen`, så det er normaliseringen som er vernet mot et dokument
skrevet for hånd i konsollet.

### Visningstider

Et element kan ha en visningstid. Uten visningstid vises det alltid. En
visningstid har opptil tre deler, og alle delene som er satt, må stemme:

| Del | Form | Regel |
|---|---|---|
| `period` | `{ from: 'MM-DD', to: 'MM-DD' }` | Inklusiv i begge ender. Er `from` etter `to`, går perioden over nyttår (`12-01`–`02-28`) |
| `days` | ukedager som tall, 1 = mandag … 7 = søndag | Elementet vises bare disse dagene |
| `time` | `{ from: 'HH:MM', to: 'HH:MM' }` | `from` ≤ klokka < `to`. Over midnatt er ikke lov |

Tida regnes i `Europe/Oslo` fra nettverksklokka (`networkNow()`), ikke
skjermens egen klokke. Tavla regner ut hva som skal vises hvert 30. sekund, så
et element kommer og går uten at noe lastes på nytt. En del som ikke kan
tolkes, droppes for seg, i stedet for å gjøre elementet usynlig. Logikken ligger
i `src/boards/schedule.js` og `src/boards/activeScreen.js`.

Elementene i detalj:

1. **Velkomstbildet** (`welcome`, bare i toppen) – logoen og
   velkomstmeldingen i ett bilde (`WelcomeScene.jsx`): Entur-logoen øverst,
   varsler og velkomstmeldingen under, og et dyr som står i landskapet nederst.
   Snø og regn faller over hele bildet, og om våren og sommeren driver skyer
   sakte over himmelen. Elementet har hilsenen (`greeting`), åpningstidene
   (`openingHours`), om dyret vises (`showAnimal`) og årstidene (`seasons`).
   Bildet bytter med årstiden (standardperiodene i parentes):

   | Årstid | Bevegelse | Dyret | Ellers i bildet |
   |---|---|---|---|
   | Jul (`12-01`–`12-31`) | snø | snømann med et lite juletre | julelys over toppen og en julestjerne som henger |
   | Vinter (`01-01`–`02-29`) | snø | isbjørn | snødekte fjell |
   | Vår (`03-01`–`05-31`) | skyer som driver | elg | grønne fjell med snø igjen på toppen, bjørker og blomster |
   | Sommer (`06-01`–`08-31`) | noen få skyer som driver | hund med en ball | sol, og en fjord med en seilbåt mellom fjellene og enga |
   | Høst (`09-01`–`11-30`) | regn | pinnsvin | fjell og et tre i høstfarger, tåke, en rød hytte med lys i vinduet, vanndammer og blader på bakken |

   **Årstidene har egne perioder per tavle** (`MM-DD`–`MM-DD`, inklusiv, kan
   gå over nyttår), satt i admin. Jul vinner når periodene overlapper, og viser
   hele julebildet; ellers gjelder rekkefølgen jul, vinter, vår, sommer, høst.
   Treffer ingen periode dagen, brukes meteorologisk årstid, så skjermen aldri
   står uten landskap. Uten velkomstbilde gjelder standardperiodene. Logikken
   ligger i `sceneAt` og `landscapeOf` i `src/boards/season.js`.

   Pærene og stjernene gløder sakte. Julelysene er hentet fra julemodusen på
   billettautomatene (`entur/automat-app`). Dyrene er illustrasjoner fra
   Linje, Enturs designsystem (`entur/design-system`, under
   `apps/documentation/src/downloads/illustrations/Animals`), i
   kontrastvarianten for Entur-blå bakgrunn. De ligger i `public/linje/`, og
   er valgt så de hører hjemme i landskapet, uten skilt eller gangfelt rundt
   seg. Hvert dyr har sin egen høyde (`ANIMALS` i `WelcomeScene.jsx`). Alt
   er SVG og CSS-animasjon, uten noe å trykke på.

   Toppen og midten var tidligere to felt, og toppen hadde et valg mellom
   intro-video og logo (`top.kind`). Samsung-skjermen i Bergen sluttet i
   desember 2026 å spille video i det hele tatt. `top.kind` lagres fortsatt
   fordi firestore.rules krever feltet, men ingenting leser det.
   `public/entur.mp4` og `/videotest.html` ligger igjen som diagnoseverktøy.
2. **Velkomsthilsen** (`greeting` i velkomstbildet) – en hilsen under
   «Velkommen til Entur Bergen». Med `'auto'` varierer hilsenen med klokkeslett
   og ukedag (god morgen, vel hjem, god helg osv.) og følger klokka, regnet ut
   hvert 30. sekund; ellers står den faste teksten fra oppsettet. `null` er
   ingen hilsen.

   **Dyret** er et eget valg på velkomstbildet («Vis dyr ved
   velkomstmeldingen» i admin), ikke en del av hilsenen: det står til venstre
   for velkomstmeldingen, uansett om tavla har hilsen, åpningstider eller bare
   overskriften. I `screen` heter det `showAnimal`; i de gamle feltene heter
   det fortsatt `staffImage`, fordi det sto en ansatt-illustrasjon der før.

   **Juletema** følger julperioden: når den gjelder, ønsker den automatiske
   hilsenen god jul (`src/boards/greeting.js`). Det er ingen bryter. Tavler
   lagret mens det var en bryter, kan ha et `christmas`-felt; det leses ikke.
   Snøen og regnet (`Falling.jsx`) og skyene (`Clouds` i `WelcomeScene.jsx`) er
   ren CSS-animasjon på `transform`.

   **Åpningstider** (`openingHours` i velkomstbildet). Sju dager med
   åpner/stenger eller «Stengt», lagt inn i et skjema. Tavla slår sammen
   dager som ligger etter hverandre og har samme verdi, slik at fem like ukedager
   blir «Mandag–Fredag 08:00–16:00». Det finnes ingen «åpent nå»-logikk.
3. **Tekstside** (`text`, i toppen og i midten, gjerne flere) – en tittel
   (påkrevd, maks 60 tegn), en tekst (valgfri, maks 280 tegn) og en
   illustrasjon fra Linje eller ingen (`TextSlide.jsx`). Teksten står på
   flaten feltet har valgt, og illustrasjonen tegnes i den lyse varianten på
   lyse flater og i kontrastvarianten på mørke. Skriften regnes ut fra den
   korteste siden av sliden. Blir innholdet for høyt for feltet, krympes
   skriften i steg til det får plass, ned til halvparten; under det klippes det
   nederst. En tekstside uten tittel, eller
   med en illustrasjon som ikke lenger finnes i katalogen, blir henholdsvis
   borte og stående uten bilde. Illustrasjonene synkes fra designsystemet, se
   [Synk av illustrasjoner](#synk-av-illustrasjoner).
4. **Driftsstatus** (`status`, bare i toppen) – viser om teamets tjenester er
   oppe (`StatusSlide.jsx`). Elementet har en tittel (valgfri, maks 60 tegn) og
   1–10 tjenester (`checks`), hver med navn (maks 40 tegn) og adressen til en
   **helsesjekk**. Øverst står et stort merke og en overskrift, for eksempel
   «Alt i orden» eller «1 av 3 tjenester er nede», og når det sist ble sjekket.
   Under står en rad per tjeneste, med de verste først. Hver tilstand har eget
   symbol og ord, ikke bare farge:

   | På tavla | Når |
   |---|---|
   | Oppe | HTTP 2xx med `status: "UP"`, eller uten `status` i svaret |
   | Nede | `status` er `DOWN` eller `OUT_OF_SERVICE`, eller HTTP 503 |
   | Ukjent | En annen `status`, eller en annen HTTP-kode enn 2xx |
   | Får ikke svar | Nettverksfeil, CORS-feil, eller ikke noe svar innen 10 sekunder |

   **En feil vises først etter to feil på rad**, så en utrulling eller et blaff
   i nettet ikke gir rødt på skjermen. Ett godt svar er nok til «Oppe» igjen.
   Klokkeslettet i «Nede siden …» er den første feilen i rekka. Før tavla vet
   noe om en tjeneste, står det «Sjekker …». Tavla husker ikke svarene utover
   det: «siden» begynner på nytt, for alle tjenestene, når elementet går ut av
   visningstiden, når en adresse legges til, fjernes eller endres, og når
   skjermen lastes på nytt. Å flytte på tjenestene eller gi dem nye navn
   nullstiller ingenting.

   Tavla spør adressene direkte fra nettleseren, hvert 60. sekund og bare mens
   elementet har visningstid. Hentingen ligger i `App`, som for været, så den
   går videre når karusellen viser noe annet. **Tavla leser bare `status` og
   navnene på komponentene** i svaret. Er tjenesten nede, vises navnene på
   komponentene som ikke er `UP`. Ingenting annet fra svaret vises, og svaret
   logges eller lagres ikke.

   Krav til adressen:

   - Den begynner med `https://`, er maks 300 tegn, og har ikke brukernavn eller
     passord i seg.
   - Den kan leses fra en nettleser uten innlogging, altså med CORS åpent for
     tavla. Kallet har ingen egne headere og ingen informasjonskapsler.
   - Den kan nås fra nettet skjermen står på. Det kan sjekkes med
     `/skjermtest.html`, se [Ruter](#ruter).

   Spring Boot-apper har ofte en slik adresse på `/actuator/health`, for
   eksempel `https://api.entur.io/products/actuator/health`. **Adressene er
   offentlige:** de ligger i tavle-dokumentet, som alle kan lese. Ikke bruk en
   adresse med nøkler i.

   Skriften krympes som på tekstsiden når det blir trangt, og toppen får mer
   plass når flere varsler vises. Får det likevel ikke plass, klippes de nederste
   radene. På høykant skjedde det i målingene da alle ti tjenester var nede og
   ett av to eller tre varsler var langt. Det verste står øverst, så de som er
   oppe, forsvinner først, men er mange nede, kan også noen av dem bli borte.
   Overskriften teller alle med den verste statusen, også de som ikke får plass.

   Logikken ligger i `src/health/`: `healthCheck.js` henter og tolker svaret,
   `healthState.js` teller feil på rad, `healthPolling.js` gjentar hentingen, og
   `healthView.js` lager tekstene.
5. **Midten** – en karusell som veksler mellom elementene hvert 30. sekund,
   med en progress-bar og en ikon-rad som viser hvilken slide som er aktiv:
   - **Vær** – værmelding for koordinatene i oppsettet, hentet direkte fra MET Norway / Yr sitt
     [locationforecast-API](https://api.met.no/weatherapi/locationforecast/2.0/).
     Viser en «Nå»-blokk (temperatur, vind, nedbør), en stripe med de neste 6
     timene, og en rad med de 4 neste dagene — alle tre uten egen flate, rett på
     bakgrunnen feltet har valgt. Værsymbolene ligger lokalt i
     `public/yrSymbols/`. Karusellen rendrer bare den aktive sliden, så
     værkomponenten avmonteres og remonteres hvert minutt — hentingen ligger
     derfor i `App` (`src/weather/metForecast.js`), som står montert hele tiden.
     Nye data hentes tidligst hvert 15. minutt, og ellers når `Expires`-headeren
     fra MET sier at varselet er utdatert. Tavla laster seg aldri på nytt av seg
     selv.
   - **Kontorkart** – SVG-plantegning av 3. etasje i Bergen med romnavn som
     etiketter. Plantegningen synkes automatisk fra `entur/plantegning` (se
     [Synk av plantegning](#synk-av-plantegning)). Det finnes bare én
     plantegning, `bergen-3`, så `plan`-parameteren har én lovlig verdi i dag.
   - **Julekalender** – 24 kvadratiske, hvite luker med røde tall i stokket
     rekkefølge. Dagens luke står stort (4 × 4 ruter) med innholdet inne i
     seg; rutenettet er 10 × 4, 8 × 5 eller 6 × 7, alt etter hva som gir størst
     luke, og rutene som blir til overs får et snøfnugg. Tidligere luker står
     åpne med stiplet ramme. Før 1. desember er alle lukket; fra 25. desember og
     ut januar er alle åpne. Datoen kommer fra nettverksklokka, ikke skjermens.
     Den dype røde flatefargen «Dyp rød» er laget for kalenderen.

     En luke er enten en **tekstluke** (bare tekst, maks 140 tegn) eller et
     **quizspørsmål** med 2–4 svaralternativer (maks 40 tegn hver) og ett
     riktig svar. Dagens quizluke viser alternativene og en QR-kode til
     svarsiden `/q/<tavle-id>`, og under står gårsdagens riktige svar. Alt
     legges inn i admin; når en luke har åpnet, er alternativene låst, men
     riktig svar kan rettes.

     Ansatte logger inn med Entur-kontoen på mobilen og kan svare én gang på
     dagens luke, fra midnatt til midnatt norsk tid. Hvert riktige svar på en
     stengt luke gir ett poeng. Under tavlas admin-side står en poengliste og
     knappen «Trekk vinner», som trekker med ett lodd per poeng
     (`crypto.getRandomValues`). Trekningen lagres ikke.

     Spørsmålene ligger i tavle-dokumentet, som er offentlig lesbart. Fasiten
     og svarene ligger i hver sin samling:

     | Samling | Dokument-ID | Hvem kan lese |
     |---|---|---|
     | `adventKeys` | `{tavle}_{YYYY-MM-DD}` | medlemmer av tavla alltid; alle (også kiosken) først når luka er stengt |
     | `adventAnswers` | `{tavle}_{YYYY-MM-DD}_{e-post}` | eieren av svaret og medlemmer av tavla |

     Reglene håndhever svarvinduet (hentet fra fasiten med `get()`), at man
     bare svarer i eget navn, og at et svar aldri kan endres — et andre svar på
     samme luke ville vært en `update`, som ikke er lov.

     **Personvern:** svarene inneholder navn og e-post til ansatte. De er bare
     lesbare for eieren og for admin av tavla, og slettes ikke automatisk —
     slett samlingen `adventAnswers` i Firestore-konsollet etter trekningen.

     Datologikken ligger i `src/boards/advent.js`, poeng og trekning i
     `src/quiz/quizModel.js`, og Firestore-kallene i `src/quiz/quizRepository.js`.
   - **Looker-side** (`looker`) – en innebygd side fra Looker Studio, som Google nå
     kaller Data Studio (`LookerSlide.jsx`). Hver side i en rapport er et eget
     element, så flere sider kan rulle i karusellen. Rapporten må ha innbygging
     slått på og være delt med alle som har lenken, for skjermen er ikke logget
     inn. **Adressen er offentlig**, siden den ligger i tavle-dokumentet.

     `src/looker/lookerUrl.js` godtar adressen fra nettleseren og hele
     innbyggingskoden, og setter sammen innbyggingsadressen selv. Tavla bygger
     aldri inn noe annet enn en side på `datastudio.google.com`.

     Rapporten bruker opptil tjue sekunder på å laste. Karusellen holder den
     derfor montert mellom visningene (`keepMounted` i `Carousel.jsx`), i
     motsetning til de andre slidene. En innebygd rapport henter ikke nye tall
     selv, så en ramme som er eldre enn 30 minutter, lastes på nytt i det den
     skjules (`lookerReload.js`). Den lastes også når nettet kommer tilbake, men
     aldri mens nettet er borte. Tavla kan ikke se inn i
     rammen og vet derfor ikke om Google viser en feil i stedet for rapporten.

     Rapporten fyller bredden, og det som er for høyt, blir kuttet. Midtfeltet er
     rundt 1080 × 930 piksler på en skjerm i høykant med bunnstripe, og lavere når
     flere varsler vises. Lag sidene 1080 × 900.
6. **Bunnstripe** (`screen.bottom`: `weather` eller `statuspage`) – en lav stripe nederst med en kompakt
   værvisning (`WeatherStripe.jsx`). «Nå»-blokka står fast til venstre med
   symbol, temperatur, vind og nedbør; til høyre veksler feltet hvert 15.
   sekund mellom de neste seks timene og de neste fire dagene. Henter
   ingenting selv — samme polling som karusellværet over. Vekslingen
   (`src/components/rotation.mjs`) og værutregningene
   (`src/weather/forecastViews.mjs`) er delt med karusellen, som ren og
   testbar logikk uten JSX.

   **Driftsmeldinger** (`statuspage`, `StatuspageStripe.jsx`) er alternativet til
   været: hendelser og vedlikehold fra
   [status.entur.org](https://status.entur.org) for tjenestene som er valgt i
   admin. Det verste står først: hendelser etter alvor, så pågående vedlikehold,
   så planlagt vedlikehold fra et døgn før det starter. Stripa viser to om gangen
   og veksler hvert 15. sekund hvis det er flere. Er en tjeneste ikke i normal
   drift uten at noen har skrevet en melding, vises tjenesten. Bare «Ingen
   driftsmeldinger» er grønt.

   `App` henter `summary.json` hvert 60. sekund, uten nøkkel. Feiler det, står det
   siste svaret i inntil 10 minutter, og så «Får ikke kontakt med
   status.entur.org». Et svar uten den formen vi venter, regnes som en feil.
   Logikken ligger i `src/statuspage/`.

   Driftsmeldingene skrives for hånd og kommer ofte etter at teamet har merket
   feilen. Driftsstatusen i toppen spør tjenestene selv.

   En værmodul bor ett sted: står den i midten eller i stripa, tilbyr ikke admin
   den i det andre feltet, og for et dokument redigert for hånd i Firestore-konsollet lar
   normaliseringen stripa vinne.

## Ruter

| Rute | Hva |
|---|---|
| `/t/<tavle-id>` | tavla |
| `/` | default-tavla (`bergen-3`), og adressefeltet rettes til `/t/bergen-3` |
| `/admin` | tavleoversikt og meldinger |
| `/admin/t/<tavle-id>` | oppsettet for én tavle |
| `/q/<tavle-id>` | svarsiden til julekalender-quizen (QR-koden på skjermen peker hit) |
| `/skjermtest.html` | testside for selve skjermen: Looker Studio og helsesjekk, se under |
| `/videotest.html` | testside for videoavspilling på skjermen |

Rot-ruten finnes fordi skjermen i resepsjonen ble satt opp mot `/` før tavlene
fikk hver sin id. Den bruker `history.replaceState`, ikke en redirect — tavla
skal aldri laste seg på nytt av seg selv. Konstanten `DEFAULT_BOARD_ID` i
[`src/routing/parseRoute.js`](src/routing/parseRoute.js) kan fjernes når
skjermen peker på `/t/bergen-3`.

Ruting skjer uten router-avhengighet: `parseRoute` er tre regexer, og kiosken
skal ikke laste kode den aldri bruker. Firebase Hosting rewriter allerede `**`
til `/index.html`, så dyplenker virker i produksjon uten ekstra konfigurasjon.

`/skjermtest.html` (`public/skjermtest.html`) er en statisk side uten React og
uten Firebase, skrevet i ES5 som `/videotest.html`. Den åpnes på
Samsung-skjermen (Tizen 6.5, Chromium 85) og svarer på to spørsmål før
driftsstatusen tas i bruk på en skjerm: om en innebygd Looker Studio-rapport
virker i nettleseren der, og om skjermen når helsesjekken
`https://api.entur.io/products/actuator/health` fra kontornettet. Siden viser
nettleserens user agent, rapporten i en ramme, og resultatet av helsesjekken
hvert 15. sekund. Begge adressene kan byttes med `?looker=` og `?health=`.

## Avgangstider

Avgangsmodulen henter fra [Entur Journey Planner v3](https://api.entur.io/journey-planner/v3/graphql),
en åpen tjeneste uten nøkkel. Den krever headeren `ET-Client-Name`, som vi setter
til `entur-velkomsttavle`. APIet er CORS-åpent, så kiosken kaller det direkte fra
nettleseren — ingen backend.

Faste verdier, ikke konfigurerbare: **6 avganger**, maks **3 timer** fram,
hentet hvert **60. sekund**. Nedtellingen regnes om hvert 15. sekund uten
nettverkskall.

Tavla viser nedtelling («om 4 min») under 20 minutter og klokkeslett ellers.
Nedtellingen regnes fra **forventet** tid, ikke planlagt — et tog som er ti
minutter forsinket skal si «om 13 min», ikke «om 3 min».

Avvik kommer i tre former, og de behandles ulikt:

| Form | Felt i APIet | På tavla |
|---|---|---|
| Forsinkelse | `expectedDepartureTime` ≠ `aimedDepartureTime` | Gul brikke, planlagt tid gjennomstreket |
| Innstilling | `cancellation` | Rød brikke. Avgangen **forsvinner ikke** |
| Situasjon | `situations[].summary` | Fritekst under destinasjonen |

> Feltet for innstilling heter `cancellation`. `cancelled` finnes ikke på
> `EstimatedCall` i v3 og gir valideringsfeil fra APIet.

Linjemerket farges etter **kategori** — `L` lokaltog grønn, `R` regiontog rød,
`F` fjerntog blå — fordi det er kodingen Bane NORs perrongskjermer bruker. Den
reisende går fra billettkontoret til sporet og møter samme farge. Linjer uten
kategori får farge etter transportmiddel fra Enturs egen palett.

`line.presentation.colour` fra APIet brukes **ikke**: det er en operatørfarge,
ikke en linjefarge. Alle tre togene fra Bergen stasjon er Vy og får samme røde,
og de fleste bussrutene har feltet tomt.

**Bane NORs trafikkmeldinger brukes ikke**, av tre uavhengige grunner: Bane NOR
er en kilde *inn* i Entur (codespace `BNR`), feeden deres sender ingen
CORS-headere og kan derfor ikke leses fra en nettleser uten proxy, og meldingene
gjelder strekninger over lange perioder framfor enkeltavganger. Strekningsarbeid
legges inn som en vanlig melding på tavla.

## Teknologi

- **React 19** – UI
- **Vite 7** – bygg og dev-server
- **Entur designsystem** (`@entur/typography`, `@entur/layout`, `@entur/icons`,
  `@entur/tokens` m.fl.) – komponenter, ikoner og fargetokens
- Styling gjøres med inline-styles og Entur-tokens (ikke Tailwind-klasser).
  Koden er skrevet i JSX (ren JavaScript), med noen få `.js`/`.d.ts`-hjelpere.

## Utvikling

Installer avhengigheter og start dev-server:

```bash
yarn install
yarn dev
```

Dev-serveren kjører på http://localhost:3000.

## Bygging

Lag en produksjonsversjon:

```bash
yarn build
```

Du kan forhåndsvise produksjonsbygget med `yarn preview`.

## Deploy til Firebase Hosting

Tavla hostes på Firebase Hosting i Entur-prosjektet `ent-tavleber-prd`
(konfigurert i `.firebaserc`).

Deploy skjer **automatisk** via GitHub Actions (`.github/workflows/deploy.yml`)
ved push til `main` som endrer kildekode, `public/`, `index.html`,
`firestore.rules` eller bygg-/hosting-config. Steget kjører `yarn test` før
bygg, og deployer deretter både Hosting og Firestore-reglene
(`--only hosting,firestore:rules`) i samme kjøring. Autentisering mot Google
Cloud er nøkkelløs via Workload Identity.

Dette krever at tjenestekontoen CI autentiserer som har
`roles/firebaserules.admin` på `ent-tavleber-prd`. Mangler rollen, feiler
deploy-steget synlig på neste push til `main` — det er med vilje: reglene må
nå produksjon for at varsler skal virke i det hele tatt, så det skal ikke
feile stille.

**Caching** (`headers` i `firebase.json`): sidene (`/`, `/t/**`, `/admin/**`,
`/q/**`) sendes med `Cache-Control: no-cache`, så nettleseren alltid spør om
det finnes en ny versjon. Uten dette cachet Firebase `index.html` i en time
per adresse, og en skjerm eller admin-side som ble lastet på nytt rett etter en
deploy, kunne fortsatt vise den gamle versjonen. Filene under `/assets/` har
innholdshash i navnet og caches i et år (`immutable`), det samme gjør videoen.

Manuell deploy fra egen maskin (krever `yarn firebase login`):

```bash
yarn deploy:firebase
```

## Varsler og admin-side

Tavla kan vise tidsstyrte meldinger i toppfeltet, under logoen. Meldingene
legges inn på `/admin` og lagres i Firestore i `ent-tavleber-prd`.

Hver melding har tittel, tekst, nivå, et tidsrom og en av/på-bryter. Nivået
styrer farge og ikon, og bruker Entur-designsystemets fire varianter:
`negative` (Kritisk), `warning` (Advarsel), `information` (Informasjon) og
`success` (Positivt). Er flere meldinger aktive samtidig, stables de med
alvorligste og nyeste øverst.

Tavla abonnerer på Firestore med `onSnapshot`, så en ny melding er på skjermen
i resepsjonen innen sekunder — uten at noen må laste siden på nytt. Tidsvinduet
reevalueres hvert 30. sekund.

### Oppsettet for én tavle

`/admin/t/<tavle-id>` har fire faner: **Skjermen**, **Meldinger**, **Tilgang**
og **Innstillinger** (navn, stedsnavn og sletting).

Skjermen-fanen har et lite **skjermkart** til venstre: de tre feltene i
omtrent samme forhold som på skjermen, i fargene feltene har valgt. Feltet med
åpent skjema er markert, og trykk på et felt blar dit. Til høyre står
**Toppen**, **Midten** og **Bunnstripa**, hver med en rad **elementkort** og
fargevalget for feltet. Et kort viser typen, det viktigste innholdet,
visningstiden i kortform og en grønn prikk når elementet vises på skjermen nå.
Pilene på kortet flytter det. «+ Legg til» tilbyr bare typene feltet kan ha og
som ikke allerede står et annet sted.

Trykk på et kort åpner skjemaet for typen under raden: velkomstbildet (hilsen,
åpningstider, dyret og årstidene), tekstsiden (tittel, tekst og en
illustrasjonsvelger med søk i hele Linje-katalogen), Looker-sider (navn og adresse), driftsmeldingene (tjenestene fra
status.entur.org), driftsstatusen (tittel og
tjenester), været, plantegningen, avgangene og julekalenderen. I driftsstatusen
har hver tjeneste en «Test»-knapp som spør adressen med en gang og viser svaret.
Testen kjøres fra din nettleser, og skjermen står på et annet nett. Alle
elementene har det samme feltet for visningstider: ukedager, klokkeslett og
periode, og «Alltid» for å fjerne den. Feil står ved feltet de gjelder, og et
kort med feil får rød ramme.

«Lagre» står fast nederst i vinduet og vises bare når det er noe å si:
ulagrede endringer, en lagring som pågår, eller utfallet av den siste. Lagringen
skriver `screen` og de gamle feltene i samme skriving, se
[Gamle tavler og dobbeltskriving](#gamle-tavler-og-dobbeltskriving).

### Gamle admin-faner

En admin-fane som ble lastet før skjermmodellen kom, kjører gammel kode. Den
lagrer med `merge: true` og skriver bare de gamle feltene, aldri `screen`. Nye
skjermer leser `screen` og ville da stått med et utdatert oppsett.

Reglene stopper det (`staleSave` i `firestore.rules`): har tavla allerede
`screen`, og en lagring endrer `carousel`, `middle`, `bottom` eller
`staffImage` uten å endre `screen`, avvises den. Ny admin endrer `screen` ved
hver lagring, fordi `toFirestoreBoard` legger en ny `screen.rev` i den hver
gang, så regelen rammer bare gamle faner. De får en lagringsfeil og må
lastes på nytt. En tavle som aldri er lagret av ny admin, kan fortsatt lagres
gammeldags, så utrullingen låser ingen ute.

Det er ikke nok at de gamle feltene er avledet fra `screen`. De kan skli fra
det, for eksempel ved en redigering i Firestore-konsollet eller når en senere
versjon avleder dem annerledes. Ny admin retter dem da opp, mens resten av
`screen` er uendret. Uten `rev` ville regelen tatt den lagringen for en gammel
fane, og å laste siden på nytt hjelper aldri. Normaliseringen ser bort fra
`rev`, så den påvirker ikke skjermen.

**Modellversjonen** står først i `rev`: `3-` og så en tilfeldig merkelapp. Den
stopper faner fra en tidligere versjon av ny admin. De skriver `screen`, så
`staleSave` slipper dem gjennom, men de kaster elementtypene de ikke kjenner,
for eksempel driftsstatusen. Reglene (`olderModel`) avviser derfor en lagring
med lavere versjon enn den som ligger i tavla. En `rev` uten versjon foran,
eller ingen `rev`, regnes som versjon 1. **Øk `MODEL_VERSION` i
[`src/boards/boardConfig.js`](src/boards/boardConfig.js) når `screen` får en ny
elementtype eller et nytt felt.** Versjonen står i `rev` og ikke i et eget felt,
fordi lagringen bruker `merge: true`: et eget felt ville blitt stående etter en
lagring fra en eldre fane.

Ny admin viser «Du har ikke lov til å lagre denne tavla. Last siden på nytt.
Hjelper ikke det, har du mistet tilgangen – be noen som har tilgang om å
legge deg til.» når en lagring avvises.

### Pålogging og tilgang

`/admin` krever innlogging med Google. Siden Entur bruker Google Workspace er
det Entur-kontoen din. Både admin-siden og Firestore-reglene krever en
verifisert `@entur.org`-adresse. Hvem som opprettet og sist endret en melding
lagres og vises i listen.

**Tilgang gis per tavle, ikke globalt.** Enhver Entur-konto kan logge inn og
opprette sin egen tavle. Den som oppretter en tavle får tilgang til den, og kan
gi andre tilgang fra tavlesiden i admin.

Tilgang er tilgang: den som har den kan endre oppsettet, publisere meldinger og
gi andre tilgang. Det finnes ingen roller. Den siste med tilgang kan ikke fjerne
seg selv — da måtte tavla vært ordnet i Firebase-konsollet.

Tilgang lagres i collectionen `memberships`, med ett dokument per person og
dokument-id lik e-postadressen i **små bokstaver**. Dokumentet inneholder en
liste `boards` med tavle-id-ene personen har tilgang til.

> **Dokument-ID-en må være e-postadressen i små bokstaver.** Reglene slår opp med
> `request.auth.token.email.lower()`, så en ID som `Ola@Entur.org` treffer ikke.
> Dette er den enkleste feilen å gjøre i konsollet.

> At tilgang ligger per bruker og ikke som en medlemsliste på tavla er ikke
> tilfeldig. En melding kan gjelde flere tavler, og reglene må avgjøre om *alle*
> tavlene i lista er dine. Med tilgang per bruker er det ett oppslag og én
> `hasOnly`. Med en medlemsliste per tavle måtte reglene iterert over lista, og
> det kan de ikke.

Den første tavla di er et spesialtilfelle: du oppretter den, men har ingen tavler
ennå, så regelen som krever at det du legger til er noe du har, ville stoppet deg.
Klienten oppgir derfor id-en den gjør krav på i feltet `claiming`, og regelen slår
opp at `createdBy` på den tavla er deg. Kravet gjelder bare din egen oppføring.

Har alle med tilgang til en tavle sluttet, må noen med Firebase-konsolltilgang
legge inn en ny oppføring i `memberships` for hånd.

### Meldingene er offentlig lesbare

Tavla er en kiosk uten pålogging og må lese meldingene uautentisert. Appen
ligger på et offentlig domene, så **meldingene kan leses av hvem som helst som
finner adressen.** Dette er akseptert fordi innholdet uansett står på en skjerm
i resepsjonen. **Ikke legg sensitiv eller intern-klassifisert informasjon i en
melding.**

Skrivetilgang krever en verifisert `@entur.org`-konto **og** tilgang til hver av
tavlene meldinga skal stå på, se [«Pålogging og tilgang»](#pålogging-og-tilgang)
over. Reglene validerer også feltene og hindrer at `createdBy`/`updatedBy` settes
til andre enn den innloggede.

### Én melding, flere tavler

En melding har feltet `boardIds` — lista over tavlene den skal stå på. Publiserer
du den samme meldinga på tre tavler, er det **én** melding: endrer du teksten,
endres den alle stedene. Skjemaet viser bare tavlene du har tilgang til.

Reglene sjekker `boardIds` både før og etter en endring. Uten sjekken på den
gamle lista kunne man tatt en melding som står på to tavler, fjernet den ene fra
lista og skrevet om teksten — altså avpublisert fra en tavle man ikke har
tilgang til.

Sletter du en tavle, røres ikke meldingene. En melding som peker på en slettet
tavle blir liggende med en id ingen renderer, og vises fortsatt på de andre
tavlene sine.

### Lokal utvikling mot emulator

Firestore-emulatoren krever Java 11+ (`brew install openjdk`).

Start emulatorene i én terminal:

```bash
yarn firebase emulators:start --only auth,firestore --project ent-tavleber-prd
```

Lag `.env.local` med:

```
VITE_USE_EMULATOR=true
```

Start dev-serveren i en annen terminal med `yarn dev`. Appen kobler seg da til
emulatoren i stedet for produksjon. Emulator-UI-et ligger på
http://localhost:4000, og Auth-emulatoren lar deg logge inn som en oppdiktet
`@entur.org`-bruker uten ekte Google-konto.

Uten `VITE_USE_EMULATOR=true` snakker `yarn dev` med **produksjons**-Firestore.

Emulatoren starter tom, men du trenger ingen oppsett-runde: logg inn og trykk
«Ny tavle», så har du en tavle du eier. Vil du heller starte med en bestemt tavle
og tilgang til den, kan du skrive begge deler med emulatorens owner-bypass:

```bash
curl -s -X POST -H 'Authorization: Bearer owner' -H 'Content-Type: application/json' \
  'http://127.0.0.1:8080/v1/projects/ent-tavleber-prd/databases/(default)/documents/memberships?documentId=din.adresse@entur.org' \
  -d '{"fields":{"boards":{"arrayValue":{"values":[{"stringValue":"bergen-3"}]}}}}'
```

### Tester

```bash
yarn test
```

Kjører Nodes innebygde test-runner over logikken som kan gå galt: tidsvindu og
sortering (`src/alerts/alertSchedule.test.mjs`), validering
(`alertValidation.test.mjs`), Firestore-mapping (`alertMapper.test.mjs`) og
domenesjekken for pålogging (`src/admin/enturAccount.test.mjs`) — pluss
værpollingen (`src/weather/metForecast.test.js`) og floorplan-transformen.

For tavler dekkes ruteparsingen (`src/routing/parseRoute.test.mjs`),
åpningstidene (`src/boards/openingHours.test.mjs`), modulkatalogen og
normaliseringen (`src/boards/boardConfig.test.mjs`), oversettelsen mellom
config og skjemaets flate draft (`src/boards/boardDraft.test.mjs`),
valideringen av oppsettskjemaet (`src/boards/boardValidation.test.mjs`),
tavle-id-er (`src/boards/boardId.test.mjs`) og tilgangslistene
(`src/access/memberships.test.mjs`). Visningstidene
(`src/boards/schedule.test.mjs`), årstidene (`src/boards/season.test.mjs`) og
utvalget av elementer som skal vises nå (`src/boards/activeScreen.test.mjs`)
har egne tester, det samme har karusellens slidebytte
(`src/components/carouselState.test.mjs`) og illustrasjonskatalogen
(`src/illustrations/illustrations.test.mjs`).

For Looker-sidene dekkes adressen (`src/looker/lookerUrl.test.mjs`) og når rammen
lastes på nytt (`lookerReload.test.mjs`). For driftsmeldingene dekkes tolkingen av
svaret, hentingen, tekstene og valgene i admin (`src/statuspage/*.test.mjs`).

For driftsstatusen dekkes tolkingen av svaret (`src/health/healthCheck.test.mjs`),
de to feilene på rad (`healthState.test.mjs`), hentingen
(`healthPolling.test.mjs`), kravene til adressen (`healthUrl.test.mjs`), tekstene
på tavla (`healthView.test.mjs`) og i admin (`healthTestMessage.test.mjs`), og
kontrasten mellom symbolet og merket (`healthColors.test.mjs`).

For avganger dekkes mapping fra GraphQL-svaret
(`src/departures/departureMapper.test.mjs`), nedtellingen
(`departureCountdown.test.mjs`), linjefargene (`lineAppearance.test.mjs`),
henting og polling (`enturDepartures.test.mjs`) og stoppestedssøket
(`stopPlaceSearch.test.mjs`).

Flatetabellen (`src/boards/surfaces.test.mjs`) kontrastmåler seg selv, for alle
ti flatene på én gang. Vekslingen mellom flere
visninger — delt av karusellen og bunnstripa — er en ren funksjon
(`src/components/rotation.test.mjs`), og det samme gjelder værutregningene
begge værvisningene bygger på (`src/weather/forecastViews.test.mjs`).

Firestore-reglene har egne tester:

```bash
yarn test:rules
```

De ligger i `firestore.rules.spec.mjs` og kjøres mot Firestore-emulatoren via
`firebase emulators:exec` (krever Java). Filnavnet slutter bevisst på
`.rules.spec.mjs` og ikke `.test.mjs`, slik at `node --test` **ikke** plukker dem
opp under vanlige `yarn test` — de ville feilet uten emulator. CI kjører begge.

Testene dekker det som faktisk kan misbrukes: grensen mellom tavler, at en
melding ikke kan avpubliseres fra en tavle du ikke har tilgang til, at ingen
kan gi seg selv tilgang, og at en gammel admin-fane verken kan lagre bare de
gamle feltene på en tavle som har `screen`, eller lagre med en lavere
modellversjon. Kjører du emulatoren fra før på port 8080, må den stoppes først —
`emulators:exec` vil ha porten selv.

## Synk av plantegning

Kontorkartet holdes oppdatert ved en ukentlig GitHub Action
(`.github/workflows/sync-floorplan.yml`, mandager kl. 06:00 UTC). Den kjører
`scripts/sync-floorplan.mjs`, som henter SVG-en og romnavnene fra
`entur/plantegning`, transformerer TSX til JSX og skriver
`src/floorplan/BergenThird.jsx` og `src/floorplan/bergenThirdLabels.json`.
Actionen oppretter en pull request kun når kilden faktisk har endret seg.

Kjøre synken lokalt (krever et GitHub-token med lesetilgang til
`entur/plantegning`):

```bash
FLOORPLAN_SYNC_TOKEN=<token> node scripts/sync-floorplan.mjs
```

Transform-logikken er dekket av tester i `scripts/floorplan-transform.test.mjs`
(se [Tester](#tester)).

## Synk av illustrasjoner

Illustrasjonene til tekstsiden er fra Linje, Enturs designsystem, og holdes
oppdatert ved en ukentlig GitHub Action
(`.github/workflows/sync-illustrations.yml`, mandager kl. 06:30 UTC). Den kjører
`scripts/sync-illustrations.mjs`, som leser
`apps/documentation/src/downloads/illustrations/` i `entur/design-system` og
skriver SVG-ene til `public/linje/illustrasjoner/` og katalogen til
`src/illustrations/catalog.json`. Actionen oppretter en pull request kun når
kilden faktisk har endret seg.

Før pull requesten opprettes, kjører actionen `yarn test` og `yarn build`.
Pull requesten lages med `GITHUB_TOKEN`, og da starter ikke CI. Feiler testene
eller bygget, feiler jobben, og ingen pull request opprettes. Synken stopper
også før den rører noe hvis den finner 0 illustrasjoner, eller under
halvparten av dem katalogen har i dag (`catalogShrinkError`). Den laster ned
til en egen mappe og bytter ut den gamle til slutt.

En kategori i kilden som ikke har norsk navn i `CATEGORY_LABELS`
(`src/illustrations/illustrations.js`), vises under «Annet», sist i velgeren.
Testutskriften nevner den, men testene feiler ikke.

Hver illustrasjon i kilden har mange varianter (kontrast, darkmode, bakgrunn,
venstre/høyre). Synken tar én lys fil og én kontrastfil per illustrasjon
(`pickVariants` i `scripts/illustrations-pick.mjs`). Mappa erstattes helt ved
hver synk, så en illustrasjon som er fjernet i kilden, forsvinner også her; en
tekstside som peker på den, står da uten bilde.

**Ingen fil over 500 KB** (`MAX_FILE_BYTES`). Skjermen skal ikke tegne SVG-er
på 1–3 MB, og repoet skal ikke bære nærmere 80 MB i en ukentlig synk. Er den
lyse fila for stor, hoppes hele illustrasjonen over; er bare kontrastfila for
stor, brukes den lyse også på mørke flater. Ved siste synk ble det 66 av 93
illustrasjoner. De 27 som hoppes over, er store scener og bakgrunner: 17
`Scenario`-scener, forsidebildet, og noen fra `Animals`, `Concepts`, `Objects`
og `Travellers`. Synken skriver ut hvilke den hopper over.

Kjøre synken lokalt (samme token som plantegningen, med lesetilgang til
`entur/design-system`):

```bash
FLOORPLAN_SYNC_TOKEN=<token> node scripts/sync-illustrations.mjs
```

Utvalget, størrelsesgrensen og vakten mot en krympet katalog er dekket av tester i
`scripts/illustrations-pick.test.mjs`.
