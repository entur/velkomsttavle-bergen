# Rampenisse: Vy-drakt

En spøk for én dag i desember 2026. Med «Vy-drakt (rampenisse)» krysset av i
admin ser velkomsttavla ut som om Vy har laget den:

- Vy-farger på alle fire feltene
- «entur» i Vy Display på hvit topp, i stedet for videoen eller logoen, satt
  opp som Entur-logoen («en» oppe, «tur» nede) med et Vy-bånd som streken
- «Velkommen om bord» som overskrift
- Vy sin «Julenisse» fra design.vy.no i stedet for ansatt-illustrasjonen
- Vy Sans som font overalt

Fontene hentes rett fra vy.no.

# Rampenisse i skjermen

Med «Rampenisse i skjermen» krysset av i admin er Entur-videoen i toppen byttet
ut med `public/rampenisse/fanget.webp`: rampenissen sitter fanget inne i
skjermen og prøver å skru fast en skjev Entur-logo. Resten av tavla flimrer i
takt med animasjonen (`skjerm/flimmer.css`), sterkest når det gnistrer og
glitcher. Står Vy-drakta på samtidig, vinner drakta toppfeltet, og ingenting
flimrer.

Det er en animert WebP og ikke en video. Samsung-skjermen i Bergen (Tizen 6.5,
Chromium 85) sluttet rundt 7. desember 2026 å spille video i det hele tatt,
også `entur.mp4` på `/videotest.html` (tidsavbrudd, også etter omstart og
tømte nettleserdata). Bilder tegnes av nettleseren selv og virker. Animasjonen
er laget for toppfeltet på høykant, 1080×768.

Animasjonen lages av `skjerm/lagAnimasjon.mjs` fra `skjerm/scene.html`,
`scene.js` og bildet av dukka (`skjerm/rampenisse.webp`). Tidslinja i
`skjerm/tidslinje.js` styrer både animasjonen og flimmeret. Skriptet trenger
`ffmpeg`, `img2webp` (`brew install webp`) og en hodeløs Chromium:

    node src/rampenisse/skjerm/lagAnimasjon.mjs

## Slå av

Fjern krysset i admin og lagre. Tavla er da som før.

## Rydde bort

1. Slett denne mappa (`src/rampenisse/`) og `public/rampenisse/`. Det tar med
   seg både Vy-drakta og rampenissen i skjermen.
2. Kjør `grep -rn rampenisse src`. Linjer merket `rampenisse` slettes; linjer
   merket `rampenisse: drakt` tilbakestilles (punkt 3). Treffene er i:
   - `src/App.jsx` (importene og `vy`/`drakt`/`nisseSkjerm` slettes; palettene,
     rot-diven, toppfeltet, overskriften og illustrasjonen tilbakestilles)
   - `src/admin/BoardConfigForm.jsx` (import og avkrysning)
   - `src/boards/boardConfig.js` (`normalizeBoardConfig` og `toFirestoreBoard`)
   - `src/boards/boardDraft.js` (`draftFrom` og `configFrom`)
   - `src/boards/boardConfig.test.mjs` og `src/boards/boardDraft.test.mjs` (`describe('vyDrakt')` og `describe('rampenisseSkjerm')` nederst i hver)
3. I `App.jsx`: linjene merket `// rampenisse: drakt` skal tilbake til formen uten `vy`/`drakt`/`nisseSkjerm`, ikke slettes. For eksempel blir
   `config ? (drakt ? drakt.top : surfacePalette(config.topSurface)) : null` til
   `config ? surfacePalette(config.topSurface) : null`. Rot-diven får
   `className="app"`, og toppfeltet blir bare
   `<TopBand kind={config.top.kind} palette={topPalette} />`.
4. Kjør `npm test` og `npm run build`.

`cleanup.test.mjs` i denne mappa passer på at merkene over stemmer så lenge
spøken ligger i koden.

Feltene `vyDrakt` og `rampenisseSkjerm` blir liggende på tavlene i Firestore, men ingenting leser dem
lenger. Firestore-reglene ble aldri endret, så der er det ingenting å rydde.
