# Stemningsbilde med årstider i toppen

## Hvorfor

Samsung-skjermen i Bergen (Tizen 6.5, Chromium 85) har sluttet å spille video,
så toppfeltet med «Intro-video» er bare mørkeblått. Toppen og velkomstfeltet
skal også bli mer julete i desember, inspirert av julemodusen på
billettautomatene (`entur/automat-app`, `apps/ui/src/seasonal/christmas`).

## Hva

- Videoen erstattes av et **stemningsbilde**: Entur-logoen midt i toppfeltet,
  et landskap med fjell nederst, og snø, regn eller skyer. Bildet bytter med årstiden.
- Den eneste bevegelsen er snøen, regnet, skyene, og pærene og stjernene som gløder
  sakte. Ingen annen animasjon (ønske fra Sturle).
- Skjermen kan ikke trykkes på, så automatenes trykke-effekt på pærene er ikke med.

| Årstid | Måneder | Bevegelse | Dyret | Bildet |
|---|---|---|---|---|
| Jul | desember | snø | snømann med et lite juletre | julelys over toppen og en julestjerne som henger (det grønne juletreet ble fjernet: snømannen har sitt eget) |
| Vinter | jan–feb | snø | isbjørn | snødekte fjell |
| Vår | mar–mai | skyer som driver | elg (vårvarianten) | grønne fjell med snø igjen på toppen, bjørker og blomster |
| Sommer | jun–aug | noen få skyer som driver | hund med en ball | grønne fjell, en sol, og en fjord med en seilbåt som ligger stille |
| Høst | sep–nov | regn | pinnsvin | fjell i høstfarger, et tre, tåke, en rød hytte med lys i vinduet, vanndammer og blader på bakken |

Dyrene er fra Linje sitt illustrasjonsbibliotek (`entur/design-system`), i
kontrastvarianten for Entur-blå bakgrunn, og står der den ansatte sto
(ønske fra Sturle). Snømann, isbjørn, pinnsvin og hund er valgt av Sturle.
Kaniner og sauer ble prøvd først, men de har et busskilt og en ferist rundt
seg og så malplasserte ut på enga; elgen om våren er mitt forslag. Hvert dyr
har sin egen høyde, så pinnsvinet står lite ved foten av høsttreet.
Blomsterblader, løvetannfnugg og blader er byttet ut med skyer som driver om
våren og sommeren og regn om høsten (ønske fra Sturle). Rampenissen (Vy-drakt og rampenisse i skjermen) er
ryddet bort i samme endring.

Snøen var før bare i midtfeltet, og bare i desember. I desember får den
automatiske hilsenen julevarianter.

## Avgjort / mine valg

- Toppen og velkomstmeldingen er **ett bilde** (`WelcomeScene.jsx`), med én
  himmel: logoen øverst, velkomstmeldingen under, og et dyr som står i
  landskapet nederst, mens snø, regn eller skyer beveger seg over hele bildet
  (ønske fra Sturle).
- Valget mellom video og logo er borte, og i admin er «Branding» og
  «Velkomstmelding» én seksjon, «Logo og velkomstmelding», uten fargevalg.
- `top.kind`, `topSurface` og `middleSurface` normaliseres og lagres som før,
  så firestore.rules ikke måtte endres og ingen tavler må lagres på nytt.
  Ingenting på skjermen leser dem. `staffImage` styrer nå om dyret vises.
- Bildet får samme høyde som topp og midtfelt hadde til sammen (40vh pluss
  midtfeltets tak på 28 eller 45vh).
- Stemningsbildet har sin egen mørkeblå himmel, som videoen hadde.
- Alt er SVG og CSS-animasjon på `transform` og `opacity`. Ingen canvas,
  ingen JavaScript per bilde, ingen individuelle transform-egenskaper
  (`scale`/`translate`/`rotate` kom i Chromium 104), ingen `:has`.
- Gløden er en radialgradient som pulserer i opasitet, ikke et blur-filter, som
  er tungt å tegne på skjermens svake prosessor.
- `LoopingVideo` med hjelperne fjernes. `public/entur.mp4` og
  `public/videotest.html` blir liggende som diagnoseverktøy.

## Alternativer

- Ny verdi `top.kind: 'season'`: penere navn, men krever endrede regler og at
  hver tavle lagres på nytt i admin. Valgt bort.
- Kopiere automatenes canvas-snø: valgt bort på grunn av ytelse. Tavla har
  allerede CSS-snø som tåler skjermen.
