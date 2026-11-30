# Design: Quiz i julekalenderen, med QR-svar, poeng og trekning

**Dato:** 2026-11-30
**Status:** Utkast etter byggersjekk, til godkjenning

## Mål

Julekalenderen på tavla (karusell-modulen `advent`) skal bli en quiz. Hver luke
er et spørsmål om Entur/kollektiv eller jul, med svaralternativer. Ansatte
skanner en QR-kode på skjermen, logger inn med Entur-kontoen på mobilen og
svarer. Hvert riktige svar gir ett poeng. I romjula trekker admin en vinner der
hvert poeng er ett lodd.

**Hvorfor:** Gjøre kontoret litt julete og få folk til å stoppe opp ved tavla
hver dag. Premien og trekningen er det som gir grunn til å komme tilbake.

## Bakgrunn / funn

- Kalenderen finnes allerede (grenen `claude/christmas-theme-advent-calendar-347a41`):
  `src/boards/advent.js` (datologikk, rutenett), `src/components/AdventCalendar.jsx`
  (24 hvite kvadratiske luker, dagens luke stor 3 × 3 med innholdet inni),
  admin-kort i `src/admin/CarouselSection.jsx` med én tekst per luke. Modulen
  lagres i tavle-dokumentet som `{ type: 'advent', doors: [24 strenger] }`.
- **Tavle-dokumentet er offentlig lesbart** (`allow read: if true` — kiosken har
  ingen innlogging). Fasiten kan derfor ikke ligge der.
- Entur-innlogging finnes: `src/admin/adminAuth.js` (Google, `hd: entur.org`,
  **popup**, ikke redirect — se kommentaren der om hvorfor redirect feiler
  stille), og reglene har `isEnturUser()` og `isMember(boardId)`.
- Firestore-regler kan `get()` andre dokumenter uten å være underlagt deres
  lesereglar, og kan sammenligne mot `request.time`. Det er nok til å håndheve
  svarvindu og «ett svar per person per dag» uten server.
- Kiosken kjører Tizen med Chromium 85 (se `src/browserBaseline.test.mjs`).
  Ingen `aspect-ratio`, `inset`, `:where()`, `Object.hasOwn`, `.at()` osv.
- Datoen på tavla kommer fra `networkNow()` (`src/time/networkClock.js`), ikke
  skjermens klokke.
- Ruting er tre regexer i `src/routing/parseRoute.js`; Firebase Hosting
  rewriter alt til `index.html`, så nye ruter trenger ingen hosting-endring.
- Utkast til 24 spørsmål: `docs/julekalender-quiz-utkast.md`.

## Mål / ikke-mål / anti-mål

**Mål**
- Alle 24 luker kan være quizspørsmål med 3–4 svaralternativer og én fasit.
- QR-kode på skjermen i dagens luke, som fører til en svarside for mobil.
- Innlogging med Entur-konto; ett svar per person per luke; bare dagens luke kan
  besvares, og bare samme dag (norsk tid).
- Skjermen viser gårsdagens riktige svar.
- Admin legger inn spørsmål, alternativer og fasit per luke.
- Admin ser deltakere med poeng og kan trekke vinner med ett lodd per poeng.
- Den som svarer, ser sin egen poengsum på svarsiden.

**Akseptert risiko:** QR-lenken er fast og kan deles. Enhver Entur-ansatt kan
da svare uten å ha stått foran tavla. I praksis er det de som ser skjermen som
deltar, og det er godt nok for en julequiz. Å kreve fysisk tilstedeværelse ville
krevd en roterende kode og en server (tilnærming B).

**Admin deltar på lik linje:** De som er medlem av tavla, kan lese fasiten
når som helst (skjemaet trenger det), og kan likevel svare og være med i
trekningen. Brukerens valg: det er en julequiz blant kolleger, og man stoler på
hverandre. Ingen utelukkelse i regler eller poengutregning.

**Ikke-mål**
- Poengtavle (leaderboard) på skjermen — det ville vist ansattes navn og
  resultater offentlig i resepsjonen.
- Fritekstsvar.
- Lagring av trekningen. Vinneren vises i admin; skjermbilde holder.
- Etterregistrering av svar for dager før svarsiden kom i drift. Poeng teller
  fra den dagen den åpner.
- Varsling (e-post/Slack) av vinner.
- Flere kalendere per år per tavle.

**Anti-mål** (ville vært en feil selv om det «virker»)
- Fasiten er lesbar for andre enn admin før luka stenger — f.eks. ved at den
  ligger i tavle-dokumentet eller i en offentlig lesbar samling uten tidslås.
- Det går an å svare på morgendagens luke, endre et avgitt svar eller svare
  flere ganger. Klienten alene skal ikke være vernet; reglene skal.
- Ansattes e-poster eller svar er lesbare for andre enn eieren selv og admin
  for tavla.
- Tavla i resepsjonen svartner eller krasjer fordi quizdata mangler, er
  halvferdig eller ikke kan leses. Kalenderen uten quiz skal fortsatt virke.

## Tilnærminger

| | Tilnærming | Avveining |
|---|---|---|
| **A (valgt)** | Alt i tavla: spørsmål i tavle-dokumentet, fasit og svar i egne Firestore-samlinger, kontroller i `firestore.rules` | Henger sammen (QR genereres selv, gårsdagens svar på skjermen), ingen manuelt arbeid i desember, testbart mot emulatoren. Koster et par dager. |
| C | Microsoft Forms bak QR-koden | Klart i morgen, men 24 spørsmål vedlikeholdes to steder, trekning i Excel, gårsdagens svar for hånd. |
| B (forkastet) | Cloud Functions for innsending og poeng | Prosjektet har ingen funksjoner; reglene i A klarer kontrollene uten server. |

Brukeren valgte A.

## Utrulling

1. **Fase 0 (30. nov):** Kalenderen slik den er på grenen i dag deployes, slik at
   luke 1 åpner 1. desember. Spørsmålene kan stå som ren tekst i lukene.
2. **Fase 1:** Quizen i dette dokumentet. Lukene får alternativer og QR-kode fra
   den dagen den deployes.

## Datamodell

### Spørsmål — i tavle-dokumentet (offentlig)

Kalender-modulen utvides:

```js
{
  type: 'advent',
  year: 2026,                     // hvilket år kalenderen gjelder
  doors: [                        // alltid 24, indeks 0 = luke 1
    { text: 'Hvilket år åpnet Bybanen i Bergen?', options: ['2006', '2010', '2014'] },
    { text: 'Gløgg på kjøkkenet kl. 14!', options: [] },   // ingen alternativer = ikke quiz
    ...
  ],
}
```

- En luke med 0 alternativer er en vanlig tekstluke (dagens oppførsel, ingen QR).
  En luke med 2–4 alternativer er et quizspørsmål.
- Normaliseringen (`normalizeDoors`) godtar fortsatt den gamle formen (streng),
  som blir `{ text, options: [] }`. Fase 0-dokumenter skal se like ut etterpå.
- **Bakoverkompatibilitet med skjermer som ikke er lastet på nytt:** Kiosken
  laster seg aldri på nytt av seg selv. Fase 0-koden leser derfor allerede
  `text` ut av objektformen (`doorText` i `advent.js`), slik at en skjerm som
  fortsatt kjører fase 0 viser spørsmålsteksten — uten alternativer og QR — i
  stedet for en tom kalender den dagen admin lagrer i ny form. Gjort før fase 0
  deployes.
- `year` settes når modulen legges til i admin (fra `networkNow()`), og kan
  endres i admin. Uten gyldig `year` brukes inneværende år.
- Grenser: tekst maks 140 tegn (som i dag), hvert alternativ maks 40 tegn, maks
  4 alternativer.
- **Endringer etter åpning** *(byggerens valg, godkjent i designet)*: Når en
  lukes `opensAt` er passert, låses alternativene og rekkefølgen deres i
  admin-skjemaet — svarene lagrer bare en indeks, så en ny rekkefølge ville
  endret hva tidligere svar betyr. Fasiten (`correct`) kan fortsatt rettes;
  poengene regnes alltid ut på nytt fra svar + fasit, så en retting slår
  gjennom for alle. Låsen er i skjemaet, ikke i reglene (admin er betrodd).

### Fasit — `adventKeys/{boardId}_{dato}` (tidslåst)

`dato` er `YYYY-MM-DD` for luka, f.eks. `bergen-3_2026-12-14`.

```js
{
  boardId: 'bergen-3',
  date: '2026-12-14',
  correct: 1,                 // indeks i options
  opensAt: Timestamp,         // dato 00:00 Europe/Oslo
  closesAt: Timestamp,        // dato + 1 døgn 00:00 Europe/Oslo
}
```

- Skrives av admin ved lagring, ett dokument per quizluke. Luker uten
  alternativer har ikke noe dokument (slett det om luka gjøres om til tekst).
- Lesing: `isMember(boardId)` når som helst; **alle (også uinnlogget kiosk)**
  når `request.time >= resource.data.closesAt`. Det er dette som lar skjermen
  vise gårsdagens svar, og som gjør fasiten hemmelig mens luka er åpen.
- Skriving: `isMember(boardId)`.
- `opensAt`/`closesAt` regnes ut i klienten fra `year` + luke-nummer i
  Europe/Oslo. Desember har ikke sommertid, så det er alltid UTC+1 — men regn
  det ut med riktig tidssone, ikke en hardkodet time, slik at testen fanger det
  om noen endrer måned.

### Svar — `adventAnswers/{boardId}_{dato}_{epost}`

```js
{
  boardId: 'bergen-3',
  date: '2026-12-14',
  email: 'ola.nordmann@entur.org',   // lowercased, som memberships
  name: 'Ola Nordmann',               // displayName fra Google, til trekningen
  choice: 1,
  answeredAt: request.time,
}
```

Regler for `create`:
- `isEnturUser()`.
- Dokument-ID-en er nøyaktig `boardId + '_' + date + '_' + callerEmail()`, og
  `email == callerEmail()` — man kan bare svare i eget navn, og ID-en gjør at
  et andre svar på samme luke er en `update`, som er forbudt.
- `get(adventKeys/{boardId}_{date})` finnes, og
  `opensAt <= request.time < closesAt`.
- `choice` er et heltall `>= 0` og `< 4`. (Reglene vet ikke hvor mange
  alternativer luka har; admin-poengutregningen teller et svar utenfor
  alternativene som feil.)
- `answeredAt == request.time`.
- Bare de kjente feltene (`keys().hasOnly([...])`).

`update` og `delete`: aldri. `read`: eieren (`resource.data.email ==
callerEmail()`) eller `isMember(boardId)`.

`list`-spørringer: admin henter alle svar for tavla med `where('boardId', '==', id)`;
regelen må være skrevet slik at den spørringen godkjennes (Firestore evaluerer
regler mot spørringen, ikke hvert dokument). Den som svarer, henter sine egne med
`where('email', '==', meg)`.

## Skjermen (kiosken)

- Dagens luke (den store, 3 × 3) viser for en quizluke: «Luke N» og dato, spørsmålet,
  alternativene merket A/B/C/D, og QR-koden.
- QR-koden peker til `https://<samme origin>/q/<boardId>` — fast URL, samme kode
  hver dag. Svarsiden finner selv dagens luke. Genereres i klienten som SVG
  (liten avhengighet uten egne avhengigheter, f.eks. `qrcode-generator`, eller
  tilsvarende), aldri via en ekstern tjeneste.
- QR-koden må kunne skannes fra ca. 1 meter: minst ~150 px på 1080p-skjermen,
  med stille sone (hvit kant) rundt. Får ikke spørsmål + alternativer + QR plass i
  3 × 3, kan den store luka bli større (f.eks. 4 × 4 eller 4 × 3); da må
  `adventGrid` og pynt-regnestykket følge med, og både liggende og høykant
  sjekkes.
- Under dagens spørsmål, eller i luka for i går: «Gårsdagens svar: B) 2010».
  Kiosken leser `adventKeys/{boardId}_{gårsdagens dato}` (lov fordi luka er
  stengt). Finnes det ikke, eller lesingen feiler, vises ingenting.
- Lesingen av gårsdagens fasit gjøres én gang når datoen skifter, ikke ved hver
  remontering av sliden (karusellen avmonterer sliden hvert bytte).
- Tekstluker (uten alternativer) vises som i dag, uten QR.

## Svarsiden (mobil) — `/q/<boardId>`

- Ny rute i `parseRoute` og `main.jsx`, lazy-lastet som admin, slik at kiosken
  ikke laster svarsiden.
- Ikke innlogget: knapp «Logg inn med Entur-konto» (samme `signIn()` som admin,
  med popup). Må testes på en ekte telefon (iOS Safari og Android Chrome) —
  popup fra et trykk skal fungere, men det er der det kan svikte.
- Innlogget, og en quizluke er åpen i dag: spørsmålet, alternativene som store
  knapper, «Send svar». Etter svar: «Svaret ditt er registrert. Fasit i morgen.»
  med valget markert. Har man svart fra før, vises det valget direkte.
- Ingen åpen quizluke i dag: en kort melding («Ingen quiz i dag» / «Kalenderen
  åpner 1. desember» / «Kalenderen er over — trekningen skjer i romjula»).
- Egen poengsum: «Du har X poeng» — regnes ut fra egne svar og fasitene som er
  lesbare (stengte luker). Dagens svar teller ikke før i morgen.
- Ingen visning av andres svar eller poeng.
- Datoen fra `networkNow()`. Reglene er sannheten; siden skal gi god melding om
  et svar avvises (f.eks. «Luka stengte ved midnatt»).
- Entur-design (`@entur/button`, `@entur/typography`), lesbar på en smal telefon.

## Admin

### Spørsmål per luke

I julekalender-kortet (`CarouselSection.jsx`) får hver luke: tekstfelt (som
i dag), 0–4 alternativfelt og et valg av riktig alternativ. Validering: har
luka alternativer, må det være minst 2, ingen tomme, og ett må være valgt som
riktig. Felt for `year`.

Lagring: tavle-dokumentet som i dag, **pluss** `adventKeys`-dokumentene i samme
operasjon (batch). Fasiten ligger aldri i tavle-dokumentet, heller ikke i
draften som skrives dit. Når admin åpner skjemaet, leses fasitene inn igjen fra
`adventKeys` (admin har lesetilgang).

### Resultater og trekning

Ny seksjon på tavlas admin-side (eller egen side under `/admin/t/<id>`),
synlig når tavla har kalender-modulen:

- Tabell: navn, e-post, antall svar, poeng. Poeng = antall svar der `choice`
  er fasitens `correct` for den datoen. Bare stengte luker teller (dagens
  åpne luke teller ikke ennå).
- Knapp «Trekk vinner»: vektet tilfeldig trekning, ett lodd per poeng, med
  `crypto.getRandomValues` (ikke `Math.random`). Viser vinneren med navn og
  poeng. Kan trekkes på nytt (f.eks. om vinneren ikke er til stede).
- Den vektede trekningen er en ren funksjon i en `.js`-fil uten JSX, testet med
  `node --test` (fordeling, null poeng gir null lodd, tom liste).

## Personvern

Svarene inneholder e-post og navn til ansatte. De er bare lesbare for eieren og
for admin for tavla. Ingen sletting er automatisert; admin kan slette samlingen
etter trekningen (manuelt i konsollet holder i år). Nevn det i README.

## Tester

- `firestore.rules.spec.mjs`: svar innenfor/utenfor vinduet, i andres navn,
  andre gang (update), feil ID, ugyldig `choice`, ekstra felt; fasit lesbar for
  medlem alltid, for uinnlogget bare etter `closesAt`; ingen kan skrive fasit
  uten medlemskap; svar lesbare for eier og medlem, ikke for andre Entur-brukere.
  Bruk emulatorens tid (`request.time`) ved å sette `opensAt`/`closesAt` rundt nå.
- `node --test`: dato → `opensAt`/`closesAt` i Europe/Oslo, normalisering av
  dører (gammel strengform og ny form, grenser), poengutregning, vektet
  trekning, nye ruter i `parseRoute`.
- Visuelt mot emulatoren (se memory/README): kiosk liggende og høykant med QR,
  svarside på smal skjerm, admin-skjemaet.
- `browserBaseline.test.mjs` må fortsatt passere for alt kiosken laster.

## Overlatt til den som bygger

- Valg av QR-bibliotek (krav: SVG, uten nettverkskall, virker i Chromium 85).
- Nøyaktig layout i den store luka, og om den må bli større enn 3 × 3.
- Om resultater/trekning er en seksjon eller en egen admin-side.
- Hvordan admin-skjemaet for alternativer ser ut, innenfor Entur-designsystemet.
- Om lagring av tavle + fasit skjer i én batch eller to skrivinger (batch
  foretrukket).
