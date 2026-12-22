# Teamskjerm del 1: skjermmodell, visningstider og ny admin – implementasjonsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Topp, midt og bunn blir lister med elementer som har visningstider. Toppen får karusell, og tekstsiden (med Linje-illustrasjon) og årstider per tavle kommer på plass. Admin tegnes om til tre felt med elementkort.

**Architecture:** En ny `screen`-modell i tavle-dokumentet normaliseres i
`boardConfig.js`. Den har gammel form som fallback, og lagres som både ny og
gammel form. Ren logikk ligger i testbare `.js`-moduler: visningstider,
årstider, aktive elementer, draft og validering. JSX-komponentene i kiosken og
i admin bare leser denne logikken.

**Tech Stack:** React 19, Vite 8 (`build.target: 'chrome85'`), Firebase JS SDK 12 (Firestore), `@entur/*` (Linje), `node --test`, `@firebase/rules-unit-testing` mot emulatoren.

**Spec:** `docs/superpowers/specs/2026-12-21-teamskjerm-driftsstatus-design.md` (del 1 og testsiden i «Leveranser og rekkefølge»). Del 2–4 får egne planer.

## Global Constraints

- Skjermen er Samsung Tizen 6.5, Chromium 85. Ingen API-er nyere enn Chromium 85 (`src/browserBaseline.test.mjs` vokter). Ingen `Array.prototype.at`, `structuredClone` eller `Object.hasOwn`.
- Et gammelt tavle-dokument uten `screen` skal gi **nøyaktig samme skjerm** som før.
- Lagring skriver `screen` **og** de gamle feltene `top.kind`, `middle`, `carousel`, `bottom` og `staffImage`, avledet fra `screen`. `carousel` ≤ 5 og `bottom` ≤ 5 (reglene).
- `screen.top` ≤ 12, `screen.middle` ≤ 12 og `screen.bottom` ≤ 1 elementer.
- Visningstider regnes i tidssonen `Europe/Oslo` fra `networkNow()`. Klokkeslett gjelder `from` ≤ t < `to`, og over midnatt er ikke lov. Perioden er `MM-DD`–`MM-DD`, inklusiv i begge ender, og kan gå over nyttår.
- Tekstsiden: tittel maks 60 tegn (påkrevd), tekst maks 280 tegn (valgfri), illustrasjon fra katalogen eller ingen.
- Standardårstider: jul `12-01`–`12-31`, vinter `01-01`–`02-29`, vår `03-01`–`05-31`, sommer `06-01`–`08-31`, høst `09-01`–`11-30`. Jul vinner, ellers gjelder rekkefølgen jul, vinter, vår, sommer, høst. Uten treff brukes meteorologisk årstid.
- Kun én av hver: `welcome`, `weather`, `floorplan`, `departures` og `advent`. Flere er lov for `text`. Været står ett sted, og bunnstripa vinner.
- Tekst i admin og på skjermen er på norsk bokmål, i tonen dagens admin har.
- Kiosken laster seg aldri på nytt av seg selv. Ingen kode skal forutsette reload.
- `yarn add` krever `--ignore-engines` i dette repoet (Node 26).

## Review Focus

1. **Gammelt Bergen-dokument** (`middle: greeting`, `carousel: weather+floorplan`, `staffImage` inne i greeting) gir samme hilsen, dyr, karusell og varsler som før. Testes i Task 4 (`legacyScreen`) og sjekkes visuelt i Task 11.
2. **Lagring fra ny admin leses av gammel kode.** `toFirestoreBoard(configFrom(draftFrom(gammelt)))` gir `carousel` og `middle` med samme innhold som det gamle dokumentet. Testes i Task 4 og regel-testen i Task 5.
3. **Periode over nyttår og 29. februar.** `{from:'12-01', to:'02-29'}` er aktiv 15. januar og 28. februar 2027, og inaktiv 1. mars. Testes i Task 1.
4. **Sommertidsskiftet.** Klokken 12:30 norsk tid 29. mars 2026 (etter skiftet) er inne i 12:00–14:00. Testes i Task 1.
5. **Alle elementer i et felt er utenfor visningstiden.** Feltet faller bort og krasjer ikke. Det gjelder også toppen: da står meldingene alene øverst. Testes i Task 6 (`activeScreen`) og sjekkes i Task 11.

---

### Task 0: Testside på Samsung-skjermen

**Files:**
- Create: `public/skjermtest.html`

Ren HTML og ES5-aktig JS, uten bygg, i samme stil som `public/videotest.html`
og `public/videotest2.html`. Les en av dem først.

- [ ] **Step 1: Lag siden.** Den har to deler:
  1. **Looker:** En `iframe` på 100 % bredde og 60vh med `src` fra query-parameteren `looker`. Standarden er `https://lookerstudio.google.com/embed/reporting/e50f8ab6-81a7-454f-b945-cfc143fc37c1/page/TlJ0C`.
  2. **Helsesjekk:** `fetch` mot query-parameteren `health` hvert 15. sekund. Standarden er `https://api.entur.io/products/actuator/health`. Siden skriver ut HTTP-status, `status` fra JSON, eller feilmeldingen, med klokkeslett.

  Øverst står `navigator.userAgent`.
- [ ] **Step 2: Sjekk lokalt.** Kjør `yarn dev` og åpne `http://localhost:3000/skjermtest.html`. Forventet: helsesjekken viser `200 UP`. Looker-rammen viser rapporten, eller en tydelig Google-feil hvis rapporten ikke er delt med lenke ennå.
- [ ] **Step 3: Commit.**
  ```bash
  git add public/skjermtest.html
  git commit -m "Testside for Looker-innbygging og helsesjekk på Samsung-skjermen"
  ```
- [ ] **Step 4: Be Sturle åpne siden på Samsung-skjermen** etter deploy, og rapportere hva den viser. Ikke vent med Task 1–11. Resultatet avgjør del 3, ikke del 1.

---

### Task 1: Visningstider (`schedule.js`)

**Files:**
- Create: `src/boards/schedule.js`
- Test: `src/boards/schedule.test.mjs`

**Interfaces:**
- Produces:
  - `type Schedule = { period?: {from:'MM-DD', to:'MM-DD'}, days?: number[] /*1=man…7=søn, sortert, unik*/, time?: {from:'HH:MM', to:'HH:MM'} }`
  - `normalizeSchedule(value: unknown): Schedule | null`: `null` når ingen gyldig del er satt
  - `osloClock(date: Date): { month: number, day: number, weekday: number /*1–7*/, minutes: number }`
  - `periodContains(period: {from,to}, { month, day }): boolean`
  - `isActiveAt(schedule: Schedule | null, date: Date): boolean`: `null` gir `true`
  - `describeSchedule(schedule: Schedule | null): string`
  - `isMonthDay(value): boolean`, `MONTH_DAY_PATTERN = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/`

- [ ] **Step 1: Skriv testene som feiler**

```js
describe('normalizeSchedule', () => {
  it('gir null for tomt, ugyldig og alt-tomt', () => {
    assert.equal(normalizeSchedule(undefined), null);
    assert.equal(normalizeSchedule({ days: [] }), null);
    assert.equal(normalizeSchedule({ time: { from: '14:00', to: '12:00' } }), null);
  });
  it('rydder dager', () => {
    assert.deepEqual(normalizeSchedule({ days: [4, 3, 3, 9, 'x'] }), { days: [3, 4] });
  });
  it('dropper ugyldig periode, beholder gyldig tid', () => {
    assert.deepEqual(
      normalizeSchedule({ period: { from: '13-01', to: '02-28' }, time: { from: '12:00', to: '14:00' } }),
      { time: { from: '12:00', to: '14:00' } });
  });
});
describe('isActiveAt', () => {
  const ons1230 = new Date('2026-12-23T11:30:00Z'); // onsdag 12:30 i Oslo
  const fokus = { days: [3, 4], time: { from: '12:00', to: '14:00' } };
  it('onsdag 12:30 er aktiv', () => assert.equal(isActiveAt(fokus, ons1230), true));
  it('14:00 er ikke aktiv', () => assert.equal(isActiveAt(fokus, new Date('2026-12-23T13:00:00Z')), false));
  it('fredag er ikke aktiv', () => assert.equal(isActiveAt(fokus, new Date('2026-12-25T11:30:00Z')), false));
  it('sommertid: 29. mars 2026 12:30 Oslo er aktiv', () =>
    assert.equal(isActiveAt({ time: { from: '12:00', to: '14:00' } }, new Date('2026-03-29T10:30:00Z')), true));
  const vinter = { period: { from: '12-01', to: '02-29' } };
  it('periode over nyttår', () => {
    assert.equal(isActiveAt(vinter, new Date('2027-01-15T12:00:00Z')), true);
    assert.equal(isActiveAt(vinter, new Date('2027-02-28T12:00:00Z')), true);
    assert.equal(isActiveAt(vinter, new Date('2027-03-01T12:00:00Z')), false);
    assert.equal(isActiveAt(vinter, new Date('2026-11-30T12:00:00Z')), false);
  });
  it('null er alltid aktiv', () => assert.equal(isActiveAt(null, ons1230), true));
});
describe('describeSchedule', () => {
  it('Alltid', () => assert.equal(describeSchedule(null), 'Alltid'));
  it('dager og tid', () => assert.equal(describeSchedule({ days: [3, 4], time: { from: '12:00', to: '14:00' } }), 'Ons, tor 12:00–14:00'));
  it('sammenhengende dager', () => assert.equal(describeSchedule({ days: [1, 2, 3, 4, 5] }), 'Man–fre'));
  it('periode', () => assert.equal(describeSchedule({ period: { from: '12-01', to: '02-28' } }), '1. des–28. feb'));
});
```

- [ ] **Step 2: Kjør testene og se at de feiler.** Kjør `node --test src/boards/schedule.test.mjs`. Forventet: FAIL, modulen finnes ikke.
- [ ] **Step 3: Implementer `src/boards/schedule.js`.** `osloClock` bruker `Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', weekday: 'short', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts`. `periodContains` sammenligner `month*100+day`. Når `from > to`, gjelder `≥ from || ≤ to`. Delene i `describeSchedule` skilles med ` · `, i rekkefølgen periode, dager, tid.
- [ ] **Step 4: Kjør testene og se at de passerer.** Kjør `node --test src/boards/schedule.test.mjs`. Forventet: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Visningstider: periode, ukedager og klokkeslett i norsk tid"`

---

### Task 2: Årstider per tavle (`season.js`, `greeting.js`)

**Files:**
- Modify: `src/boards/season.js` (erstatt hele)
- Modify: `src/boards/greeting.js:24-27`
- Test: `src/boards/season.test.mjs` (skriv om), `src/boards/greeting.test.mjs` (tilpass)

**Interfaces:**
- Consumes: `periodContains`, `osloClock` og `MONTH_DAY_PATTERN` fra Task 1.
- Produces:
  - `SCENES = ['christmas', 'winter', 'spring', 'summer', 'autumn']`
  - `DEFAULT_SEASONS: Record<Scene, {from, to}>`, verdiene i Global Constraints
  - `normalizeSeasons(value): Record<Scene, {from, to}>`, der hver ugyldig årstid får standardverdien
  - `sceneAt(date: Date, seasons = DEFAULT_SEASONS): Scene`
  - `landscapeOf(scene): 'winter'|'spring'|'summer'|'autumn'`, der `christmas` gir `'winter'`
  - `greetingAt(date: Date, { christmas = false } = {}): string`

  `isChristmasSeason` og `seasonAt` **fjernes**.

- [ ] **Step 1: Skriv testene som feiler.** Det skal være én test per punkt:
  - `sceneAt(new Date('2026-12-15T12:00:00Z'))` → `'christmas'`
  - `sceneAt(new Date('2026-01-15T12:00:00Z'))` → `'winter'`
  - 15. april → `'spring'`, 15. juli → `'summer'`, 15. oktober → `'autumn'`
  - Med `{ ...DEFAULT_SEASONS, christmas: { from: '11-20', to: '01-06' } }` gir 25. november `'christmas'` og 3. januar 2027 `'christmas'`
  - Med `autumn: { from: '09-01', to: '10-31' }` og ellers standard gir 15. november meteorologisk `'autumn'` (fallback)
  - `normalizeSeasons({ summer: { from: 'x', to: '08-31' } }).summer` → `DEFAULT_SEASONS.summer`
  - `landscapeOf('christmas')` → `'winter'`
  - `greetingAt(fredag 15:00, { christmas: true })` → `'God jul, og en strålende helg!'`
  - `greetingAt(fredag 15:00)` → `'Vi håper du får en strålende helg!'`
- [ ] **Step 2: Kjør testene og se at de feiler.** Kjør `node --test src/boards/season.test.mjs src/boards/greeting.test.mjs`. Forventet: FAIL.
- [ ] **Step 3: Implementer.** `sceneAt` bruker `osloClock` (Oslo-dato) og tester `SCENES` i rekkefølge. Fallbacken er dagens månedstabell. `greetingAt` velger tekstsett ut fra argumentet, ikke datoen.
- [ ] **Step 4: Rett kallene.** Kjør `grep -rn "isChristmasSeason\|seasonAt\|greetingAt" src`. Midlertidig i `App.jsx` (Task 7 skriver om dette): `const scene = sceneAt(now)`, `christmas = scene === 'christmas'`, `season = landscapeOf(scene)` og `greetingAt(new Date(), { christmas })`.
- [ ] **Step 5: Kjør alle testene.** Kjør `yarn test`. Forventet: PASS.
- [ ] **Step 6: Commit.** `git commit -m "Årstider med egne perioder; jul vinner og viser hele julebildet"`

---

### Task 3: Linje-illustrasjoner (synk og katalog)

**Files:**
- Create: `scripts/illustrations-pick.mjs`, `scripts/illustrations-pick.test.mjs`, `scripts/sync-illustrations.mjs`
- Create (generert): `public/linje/illustrasjoner/*.svg`, `src/illustrations/catalog.json`
- Create: `src/illustrations/illustrations.js`, `src/illustrations/illustrations.test.mjs`
- Modify: `.github/workflows/sync-floorplan.yml` (eget steg og egne `add-paths`, eller en egen workflow, `sync-illustrations.yml`, etter samme mal. Velg det siste hvis PR-ene skal være adskilte.)

**Kilde:** `entur/design-system`, `apps/documentation/src/downloads/illustrations/<Kategori>/[<Undermappe>/]<Navn>/SVG/*.svg`.
Filnavnene har varianter: `<Navn>.svg`, `-contrast`, `-darkmode`, `-background*`,
og noen har `left`/`right`.

**Interfaces:**
- Produces:
  - `pickVariants(fileNames: string[]): { light: string, dark: string } | null`
    - `light` er filen uten `contrast`, `darkmode` og `background`.
    - `dark` er `-contrast`-varianten uten `background`, og ellers `light`.
    - Finnes `left`/`right`, velges `left`.
  - `catalog.json`: `[{ id: string /*slug: kategori-navn, [a-z0-9-]*/, category: string /*mappenavnet*/, name: string, light: string /*filnavn*/, dark: string }]`
  - `ILLUSTRATIONS` (katalogen), `CATEGORY_LABELS: Record<category, norsk navn>`, `isIllustrationId(id): boolean` og `illustrationSrc(id, mode: 'light'|'dark'): string | null`, som gir `/linje/illustrasjoner/<fil>`

- [ ] **Step 1: Skriv testene som feiler** i `scripts/illustrations-pick.test.mjs`:
  - `pickVariants(['Clock.svg','Clock-contrast.svg','Clock-darkmode.svg','Clock-background.svg'])` → `{ light: 'Clock.svg', dark: 'Clock-contrast.svg' }`
  - `pickVariants(['Dog left.svg','Dog left-contrast.svg','Dog right.svg','Dog right-contrast.svg'])` → `{ light: 'Dog left.svg', dark: 'Dog left-contrast.svg' }`
  - `pickVariants(['Bus.svg'])` → `{ light: 'Bus.svg', dark: 'Bus.svg' }`
  - `pickVariants(['Bus-background.svg'])` → `null`
- [ ] **Step 2: Kjør testene og se at de feiler.** Kjør `node --test scripts/illustrations-pick.test.mjs`. Forventet: FAIL.
- [ ] **Step 3: Implementer `pickVariants`, og deretter `sync-illustrations.mjs`.** Skriptet bruker samme token- og `fetchRaw`-mønster som `scripts/sync-floorplan.mjs`. Det går gjennom treet med Contents-API-et og finner mapper som heter `SVG`. Navnet er mappen over `SVG`. Skriptet skriver filene som `<id>.svg` og `<id>-kontrast.svg`, og skriver `catalog.json` sortert på kategori og navn. Det rører ikke de eksisterende `public/linje/*.svg`, som velkomstbildet bruker.
- [ ] **Step 4: Kjør synken én gang.** Kjør `GITHUB_TOKEN=$(gh auth token) node scripts/sync-illustrations.mjs`. Forventet: rundt 100 oppføringer i `catalog.json`, og en mappe på rundt 20 MB. Er mappen over 30 MB, stopp og meld fra før commit.
- [ ] **Step 5: Skriv testene for `illustrations.js`** og se at de feiler:
  - `isIllustrationId(ILLUSTRATIONS[0].id)` → `true`
  - `isIllustrationId('finnes-ikke')` → `false`
  - `illustrationSrc(id, 'dark')` slutter på `-kontrast.svg` eller `.svg`
  - Hver kategori i katalogen har en verdi i `CATEGORY_LABELS`
- [ ] **Step 6: Implementer `illustrations.js`** og kjør `yarn test`. Forventet: PASS.
- [ ] **Step 7: Lag workflowen.** Den kjører hver uke og lager PR, etter mønsteret i `sync-floorplan.yml`.
- [ ] **Step 8: Commit.** `git commit -m "Linje-illustrasjoner: synk fra design-system og katalog"`

---

### Task 4: Skjermmodellen i `boardConfig.js`

**Files:**
- Modify: `src/boards/boardConfig.js`
- Test: `src/boards/boardConfig.test.mjs`

**Interfaces:**
- Consumes: `normalizeSchedule` (Task 1), `normalizeSeasons` og `DEFAULT_SEASONS` (Task 2), `isIllustrationId` (Task 3).
- Produces:
  - `FIELDS = ['top', 'middle', 'bottom']`, `FIELD_LIMITS = { top: 12, middle: 12, bottom: 1 }`
  - `ELEMENT_TYPES`:
    - `welcome: { fields: ['top'], multiple: false }`
    - `text: { fields: ['top', 'middle'], multiple: true }`
    - `weather: { fields: ['middle', 'bottom'], multiple: false }`
    - `floorplan`, `departures` og `advent`: `{ fields: ['middle'], multiple: false }`
  - `MODULE_LABELS` får `welcome: 'Velkomstbilde'` og `text: 'Tekstside'`.
  - `TEXT_TITLE_MAX_LENGTH = 60`, `TEXT_BODY_MAX_LENGTH = 280`, `ELEMENT_ID_PATTERN = /^[a-z0-9-]{1,40}$/`
  - Element (normalisert): `{ id, type, schedule: Schedule|null, ...typefelt }`. Typefeltene er:
    - `welcome`: `{ greeting: 'auto'|string|null, openingHours: Day[]|null, showAnimal: boolean, seasons }`
    - `text`: `{ title, body, illustration: string|null }`
    - `weather`, `floorplan`, `departures` og `advent`: som dagens moduler
  - `normalizeBoardConfig(id, data)` → `{ id, name, placeName, top:{kind}, topSurface, middleSurface, carouselSurface, bottomSurface, screen: { top, middle, bottom } }`. Feltene `middle`, `carousel`, `bottom` og `staffImage` på toppnivå **fjernes** fra den normaliserte configen.
  - `legacyScreen(source)` → `screen` bygget fra gamle felt. Id-ene er `velkomst` og ellers typen.
  - `legacyFieldsFrom(screen)` → `{ staffImage, middle, carousel, bottom }`
  - `toFirestoreBoard(config, userEmail)` skriver `screen` + `legacyFieldsFrom(config.screen)` + `top`, overflatene, `name`, `placeName` og `updatedBy`.
  - `findElement(list, type)` erstatter `findModule`. Behold `findModule` som alias til alle kallene er flyttet.

- [ ] **Step 1: Skriv testene som feiler.** Skriv om eksisterende tester til `screen`, og legg til disse:
  - **Gammelt Bergen-dokument** (`bergenDocument()`) gir:
    - `screen.top`: `[{ id: 'velkomst', type: 'welcome', schedule: null, greeting: 'auto', openingHours: null, showAnimal: true, seasons: DEFAULT_SEASONS }]`
    - `screen.middle.map(e => e.type)`: `['weather', 'floorplan']`
    - `screen.bottom`: `[]`
  - **Dokument med `screen`:** et `text`-element med `illustration: 'finnes-ikke'` får `illustration: null`. Tittel over 60 tegn kuttes. Uten tittel faller elementet bort.
  - **Kun én av hver:** to `weather` i `screen.middle` gir ett. Er `weather` både i bunnen og midten, vinner bunnen. To `text` beholdes i rekkefølge.
  - **Ukjent type og feil felt:** `{type:'welcome'}` i `middle` faller bort, og `{type:'kantinemeny'}` faller bort.
  - **Grense:** 13 `text` i `top` gir 12.
  - **Manglende eller ugyldig `id`** får `${type}-${indeks}`.
  - **Bakoverkompatibilitet:** `toFirestoreBoard(normalizeBoardConfig('bergen-3', bergenDocument()), 'ola@entur.org')` har:
    - `middle`: `[{ type: 'greeting', text: 'auto' }]`
    - `carousel`: samme to moduler som i dokumentet
    - `staffImage`: `true`
    - `screen.top[0].type`: `'welcome'`
  - **Gammel `carousel` ≤ 5:** `legacyFieldsFrom` med 12 elementer i midten gir høyst én av hver gammel type.
- [ ] **Step 2: Kjør testene og se at de feiler.** Kjør `node --test src/boards/boardConfig.test.mjs`. Forventet: FAIL.
- [ ] **Step 3: Implementer.** Normaliseringen går gjennom **dokumentlisten** i rekkefølge. Det er ikke lenger katalogen som bestemmer rekkefølgen, for den bestemmes i admin. Typer som ikke er `multiple`, følges med et `Set` på tvers av feltene. Bunnen normaliseres først, slik at været der vinner.
- [ ] **Step 4: Kjør alle testene.** Kjør `yarn test`. Forventet: PASS. `boardDraft.test.mjs` feiler til Task 8. Merk de testene `todo` med en henvisning til Task 8, i stedet for å slette dem.
- [ ] **Step 5: Commit.** `git commit -m "Skjermmodell: screen med elementer, gammel form som fallback og dobbeltskriving"`

---

### Task 5: Firestore-regler for `screen`

**Files:**
- Modify: `firestore.rules` (`isValidBoard`)
- Test: `firestore.rules.spec.mjs`

- [ ] **Step 1: Skriv testene som feiler:**
  - Medlem lagrer `board({ screen: { top: [], middle: [], bottom: [] } })` → lykkes
  - `screen.middle` med 13 elementer → avvises
  - `screen.bottom` med 2 elementer → avvises
  - `screen: 'tull'` → avvises
  - Rundturen på linje 256–290 bruker ny `draftFrom`/`configFrom` (Task 8). Til da brukes `toFirestoreBoard(normalizeBoardConfig(...))` → lykkes
- [ ] **Step 2: Kjør testene og se at de feiler.** Kjør `yarn test:rules` (krever Java; se README). Forventet: FAIL på 13 og 2.
- [ ] **Step 3: Legg til regelen** i `isValidBoard`:
  `&& (!d.keys().hasAny(['screen']) || (d.screen is map && d.screen.top is list && d.screen.top.size() <= 12 && d.screen.middle is list && d.screen.middle.size() <= 12 && d.screen.bottom is list && d.screen.bottom.size() <= 1))`
- [ ] **Step 4: Kjør testene og se at de passerer.** Kjør `yarn test:rules`. Forventet: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Regler: grovvalidering av screen"`

---

### Task 6: Aktive elementer

**Files:**
- Create: `src/boards/activeScreen.js`, `src/boards/activeScreen.test.mjs`

**Interfaces:**
- Consumes: `isActiveAt` (Task 1).
- Produces: `activeScreen(screen, date): { top, middle, bottom }`, med samme form som `screen`, filtrert.

- [ ] **Step 1: Skriv testene som feiler:**
  - Fokustid-tekst (ons/tor 12–14) + `welcome` i toppen gir onsdag 12:30 begge, i rekkefølge, og onsdag 15:00 bare `welcome`.
  - Er alle elementene i midten utenfor tid, blir `middle` `[]`.
  - Elementer uten `schedule` er alltid med.
- [ ] **Step 2: Kjør testene og se at de feiler.** Forventet: FAIL.
- [ ] **Step 3: Implementer**, og kjør testene. Forventet: PASS.
- [ ] **Step 4: Commit.** `git commit -m "activeScreen: elementene som skal vises nå"`

---

### Task 7: Kiosken: toppkarusell, tekstside og meldinger

**Files:**
- Modify: `src/App.jsx`, `src/components/WelcomeScene.jsx`, `src/components/AlertBanner.jsx`, `src/components/Carousel.jsx`
- Create: `src/components/TopField.jsx`, `src/components/TextSlide.jsx`, `src/alerts/useBoardAlerts.js`

**Interfaces:**
- Consumes: `activeScreen` (Task 6), `sceneAt` og `landscapeOf` (Task 2), `illustrationSrc` (Task 3), og `config.screen` (Task 4).
- Produces:
  - `useBoardAlerts(boardId): Alert[]`, med abonnement og 30 sekunders reevaluering, flyttet ut av `AlertBanner`
  - `AlertBanner({ alerts })`, som bare viser
  - `WelcomeScene({ alertSlot, heading, greetingText, openingHoursDays, showAnimal, scene, fillsField })`. `season` og `christmas` utledes av `scene`, og `hasCarousel` og `hasBottom` erstattes av `fillsField` og `hasBottom`, slik `sceneHeight` krever.
  - `TextSlide({ title, body, illustration, palette })`
  - `TopField({ boardId, elements, palette, welcomeProps, hasMiddle, hasBottom })`
  - `Carousel({ slides: Array<{ id, node }>, palette })`, der `key` er `id`

**Oppførsel som må holde:**
- **Rendering av toppen:**
  - Er `elements` nøyaktig ett `welcome`, rendrer `TopField` `WelcomeScene` med dagens høyde (`sceneHeight`), og `<AlertBanner>` går inn som `alertSlot` på samme sted som i dag.
  - Ellers får feltet `height: TOP_FIELD_HEIGHT`. Start med `'42vh'` og mål på høykant 1080×1920. Det blir en karusell med `topSurface`-palett, og `AlertBanner` står øverst i feltet, over sliden. Når `welcome` er sliden, går meldingene i `alertSlot` som før.
  - Uten elementer rendrer `TopField` bare `AlertBanner`.
- **Abonnementet** på meldinger (`useBoardAlerts`) ligger i `TopField`. Det skal ikke kobles til på nytt ved hvert slidebytte.
- **`App`:**
  - `now` ligger i en tilstand som oppdateres hvert 30. sekund fra `networkNow()`. `active = activeScreen(config.screen, now)`.
  - Været og avgangene finnes i **hele** `config.screen`, ikke bare i det aktive, slik at pollingen ikke stopper og starter med visningstidene.
  - Hilsenen følger velkomstelementets `seasons`: `sceneAt(now, welcome.seasons)`.
- **`TextSlide`:**
  - Tittelen er `Heading1`, og teksten er `LeadParagraph` fra `@entur/typography`.
  - Illustrasjonen er `img alt=""` med `illustrationSrc(id, palette.mode)`. Den står over teksten når sliden er høyere enn bred, og til venstre ellers.
  - Mål sliden med `ResizeObserver`, som finnes i Chromium 64+. `matchMedia('(orientation: portrait)')` holder ikke, fordi den måler hele skjermen og ikke feltet.
- **Liggende skjerm:** Ingenting skal flyte utenfor skjermen ved 1920×1080. Sjekkes i Task 11.

- [ ] **Step 1: Implementer `useBoardAlerts` og `AlertBanner({alerts})`.** Kjør `yarn test`. Forventet: PASS, med `alertSchedule.test.mjs` uendret.
- [ ] **Step 2: Implementer `TextSlide`, `TopField`, `WelcomeScene`, `Carousel` og `App`** etter oppførselen over.
- [ ] **Step 3: Kjør bygg og tester.** Kjør `yarn build && yarn test`. Forventet: begge OK, og `browserBaseline` PASS.
- [ ] **Step 4: Commit.** `git commit -m "Kiosk: toppkarusell, tekstside og meldinger som følger toppfeltet"`

---

### Task 8: Draft og validering for ny admin

**Files:**
- Modify (skriv om): `src/boards/boardDraft.js`, `src/boards/boardValidation.js`
- Create: `src/boards/elementId.js`
- Test: `src/boards/boardDraft.test.mjs`, `src/boards/boardValidation.test.mjs` (skriv om)

**Interfaces:**
- Consumes: Task 1–4.
- Produces:
  - `newElementId(): string`, 8 tegn `[a-z0-9]` fra `crypto.getRandomValues`
  - Draft: `{ id, name, placeName, topKind, topSurface, middleSurface, carouselSurface, bottomSurface, screen: { top: ElementDraft[], middle, bottom } }`
  - `ElementDraft = { id, type, schedule: ScheduleDraft, ...typefelt }`
    - `ScheduleDraft = { days: number[], timeFrom: '', timeTo: '', periodFrom: '', periodTo: '' }`, der periodene er på formen `MM-DD`
    - `welcome`: `{ greetingMode: 'auto'|'text'|'none', greetingText, openingHoursEnabled, days, showAnimal, seasons: Record<Scene,{from,to}> }`
    - `text`: `{ title, body, illustration: string|null }`
    - `weather`: `{ name, lat: string, lng: string }`
    - `floorplan`: `{ plan }`
    - `departures`: `{ stopPlaceId, stopPlaceName }`
    - `advent`: `{ year: string, doors: [...{ correct, savedOptionCount }] }`
  - `draftFrom(board, { year })` og `configFrom(draft)`. Rundturen er tapsfri for alt i `screen`.
  - `scheduleFromDraft(ScheduleDraft): Schedule|null`
  - `addElement(draft, field, type, { year, id })`: nye elementer har tomme felt, og `welcome` får `DEFAULT_SEASONS` og `greetingMode: 'auto'`
  - `removeElement(draft, field, id)`, `moveElement(draft, field, id, delta: -1|1)` og `updateElement(draft, field, id, changes)`
  - `availableTypes(draft, field): string[]`, som respekterer `ELEMENT_TYPES` og `FIELD_LIMITS`, og ikke tilbyr typer uten `multiple` som allerede står i et felt
  - `elementSummary(element: ElementDraft): string`, med teksten på kortet: stoppested, tittel, «Jul nå» eller tilsvarende årstid, værstedet osv.
  - `adventKeysFrom(draft, { now })`, med samme kontrakt som i dag, men leser advent-elementet
  - `canEditOption` er uendret.
  - `validateBoardInput(draft): Record<string, string>`. Nøklene er `name` og `placeName`, og ellers `${elementId}.${felt}`. Feltene er `schedule`, `title`, `body`, `greetingText`, `openingHours`, `seasons`, `weatherName`, `weatherLat`, `weatherLng`, `stopPlace`, `advent`, `adventYear`, og overflatenavnene som i dag.
  - `errorsFor(errors, elementId): Record<string,string>`

- [ ] **Step 1: Skriv testene som feiler.** Behold intensjonen i de eksisterende `boardDraft`- og `boardValidation`-testene, skrevet om til elementer (advent-fasiter, `canEditOption`, åpningstider, koordinater, stoppested). Legg til:
  - **Rundtur:** `configFrom(draftFrom(normalizeBoardConfig('b', doc)))` deepEqual `normalizeBoardConfig('b', doc)` minus `id`-normalisering. Det gjøres for ett gammelt dokument og ett med `screen` som har alle typene.
  - **`addElement`:**
    - `addElement(d, 'top', 'text', { id: 'abc' })` gir et nytt kort sist i `top`, med `schedule` tomt.
    - `availableTypes(d, 'middle')` med vær i bunnen gir ikke `weather`.
    - `availableTypes(d, 'top')` med `welcome` gir fortsatt `text`, men ikke `welcome`.
  - **`moveElement`:**
    - `moveElement(d, 'middle', idB, -1)` bytter plass på A og B.
    - Er elementet først, gir `-1` uendret draft.
  - **Validering:**
    - Tid med bare `timeFrom` gir `${id}.schedule` = `'Fyll inn både fra og til, eller ingen av dem'`.
    - `12:00`–`11:00` gir `'Til må være etter fra'`.
    - Periode `02-30` gir `'Skriv datoen som DD.MM, for eksempel 01.12'`. Admin viser `DD.MM`, men draften lagrer `MM-DD`.
    - Tekst uten tittel gir `${id}.title` = `'Tittel er påkrevd'`, og tittel med 61 tegn gir `'Tittel kan være maks 60 tegn'`.
    - Årstid med ugyldig dato gir `${id}.seasons`.
  - **`elementSummary`:** et `text`-element med tittel «Fokustid» gir `'«Fokustid»'`, og `departures` gir stoppestedsnavnet.
- [ ] **Step 2: Kjør testene og se at de feiler.** Kjør `node --test src/boards/boardDraft.test.mjs src/boards/boardValidation.test.mjs`. Forventet: FAIL.
- [ ] **Step 3: Implementer.** Fjern `carouselCards`, `availableCarouselTypes`, `addCarouselModule`, `removeCarouselModule`, `bottomModule` og `setBottomModule`.
- [ ] **Step 4: Kjør alle testene.** Kjør `yarn test`. Forventet: PASS, og `todo`-testene fra Task 4 er fjernet.
- [ ] **Step 5: Oppdater og kjør regeltestene.** Oppdater rundturen i `firestore.rules.spec.mjs` til ny `draftFrom`/`configFrom`, og kjør `yarn test:rules`. Forventet: PASS.
- [ ] **Step 6: Commit.** `git commit -m "Admin-draft med elementer, visningstider og validering per element"`

---

### Task 9: Admin: faner, skjermkart, felt og elementkort

**Files:**
- Modify: `src/admin/BoardAdmin.jsx`, `src/admin/BoardConfigForm.jsx`, `package.json` (`@entur/tab`)
- Create: `src/admin/screen/ScreenEditor.jsx`, `ScreenMap.jsx`, `FieldSection.jsx`, `ElementCard.jsx`, `ElementEditor.jsx`, `ScheduleField.jsx`, `SaveBar.jsx`
- Delete: `src/admin/CarouselSection.jsx`, `src/admin/BottomSection.jsx`, `src/admin/ModuleCard.jsx`
- Modify: `src/admin/admin.css`

**Interfaces:**
- Consumes: hele Task 8 og `isActiveAt` (Task 1).
- Produces: `ElementEditor` velger typeskjema ut fra `element.type` og sender `onChange(changes)`. Typeskjemaene kommer i Task 10, og fram til da viser den bare `ScheduleField` og «Fjern element».

**Oppførsel** (skisse A i spec og `.superpowers/brainstorm/…/admin-layout.html`):
- **Fanene** er `Skjermen` (standard), `Meldinger` (`BoardAlerts`), `Tilgang` (`BoardAccess`) og `Innstillinger`. Under `Innstillinger` står navn, stedsnavn og «Slett tavla».
  - `BoardConfigForm` eier draften for både `Skjermen` og `Innstillinger`. Fanene skjules med `hidden` i stedet for å avmonteres, så draften ikke går tapt.
  - Installer fanene med `yarn add @entur/tab --ignore-engines`. Feiler det, eller passer ikke stilen sammen med `@entur/tokens` 3.x, lages en rad med `SecondaryButton`/`TertiaryButton` med `aria-pressed`, og valget skrives i commit-meldingen.
- **`ScreenEditor`:**
  - Til venstre står `ScreenMap`, 92 px bred med `position: sticky; top: 1rem`. Den viser tre felt i forholdet 4:5:1. Feltet med åpent skjema er markert, og trykk på et felt kjører `scrollIntoView`. Under 900 px skjules kartet.
  - Til høyre står tre `FieldSection`-er: «Toppen», «Midten» og «Bunnstripa».
- **`FieldSection`:**
  - Øverst står tittel og hjelpetekst. For karusellene er teksten `Karusell · {n} elementer, {m} vises nå`. For bunnstripa er den `Én stripe nederst`.
  - Fargevelgeren `SurfacePicker` står i hver seksjon: `topSurface` i Toppen, `carouselSurface` i Midten og `bottomSurface` i Bunnstripa.
  - Kortene står i en vannrett rad med `overflow-x: auto` og `scroll-snap`. Det siste kortet er «+ Legg til», som viser en meny med `availableTypes`. I bunnstripa heter det «Velg» når stripa er tom, og stripa har høyst ett kort.
- **`ElementCard`:** 160 px bred, og viser:
  - `MODULE_LABELS[type]`
  - `elementSummary`
  - en brikke med `describeSchedule(scheduleFromDraft(...))`
  - en prikk som er grønn (`isActiveAt(..., networkNow())`) eller grå
  - rød ramme ved valideringsfeil (`errorsFor`) og koral ramme når kortet er valgt
  - knappene ← og → (`moveElement`), som er skjult i bunnstripa
- **Valgt kort:** Det åpner `ElementEditor` under raden, i samme `FieldSection`. Bare ett skjema er åpent om gangen på hele siden.
- **`ScheduleField`:**
  - sju brikker (Man–Søn) som veksler
  - `fra`/`til` som `TextField` med `placeholder="12:00"`
  - en periode som to `TextField` i formatet `DD.MM`
  - knappen «Alltid», som tømmer alt
  - en linje som forhåndsviser `describeSchedule`
- **`SaveBar`:** `position: sticky; bottom: 0`. Den vises når draften er endret siden lagring, og har «Lagre» og feil- og suksessmeldingene som `BoardConfigForm` har i dag. Ved lagringsfeil åpnes det første kortet med feil.

- [ ] **Step 1: Installer fanene og bygg strukturen** (faner, kart, felt og kort), med `ElementEditor` som bare har `ScheduleField`.
- [ ] **Step 2: Sjekk i nettleseren mot emulatoren.** Se minnet om å verifisere tavla mot emulatoren for testbruker-innloggingen. Åpne `/admin/t/bergen-3` med et gammelt Bergen-dokument. Forventet:
  - Toppen har ett kort, «Velkomstbilde», og Midten har «Været» og «Plantegning».
  - Den grønne prikken vises, og kortet kan flyttes til høyre og venstre.
  - Det er ingen feil i konsollen.
- [ ] **Step 3: Kjør bygg og tester.** Kjør `yarn build && yarn test`. Forventet: OK.
- [ ] **Step 4: Commit.** `git commit -m "Admin: faner, skjermkart og elementkort per felt"`

---

### Task 10: Admin: skjemaene for hver type

**Files:**
- Create: `src/admin/screen/fields/WelcomeFields.jsx`, `SeasonsField.jsx`, `TextFields.jsx`, `IllustrationPicker.jsx`
- Modify: `src/admin/WeatherFields.jsx`, `src/admin/StopPlaceField.jsx` (bare kallet), `src/admin/AdventDoorsField.jsx`, `src/admin/AdventResults.jsx` (plassering)
- Delete: `src/admin/WelcomeSection.jsx`

**Oppførsel:**
- **`WelcomeFields`:**
  - Hilsen har tre valg: automatisk, egen tekst eller ingen.
  - Åpningstider har samme sju-dagers-skjema som i dag, flyttet fra `WelcomeSection`.
  - Avkrysningsboksen «Vis dyr ved velkomstmeldingen».
  - `SeasonsField`.
  - Stedsnavnet står **ikke** her, men under `Innstillinger` (Task 9).
- **`SeasonsField`:** fem rader (Jul, Vinter, Vår, Sommer og Høst), hver med fra–til i `DD.MM`. Den viser også teksten «Nå: {årstid}» (`sceneAt(networkNow(), scheduleSeasons)`) og knappen «Tilbakestill», som gir `DEFAULT_SEASONS`.
- **`TextFields`:** tittel (maks 60) og tekst (`TextArea`, maks 280), begge med tegnteller, og `IllustrationPicker`.
- **`IllustrationPicker`:**
  - Knappen «Velg illustrasjon» viser valgt miniatyr, eller «Ingen».
  - Når den åpnes, vises et søkefelt og kategoriene i rekkefølgen i `CATEGORY_LABELS`, med `loading="lazy"`-miniatyrer på 72 px (`illustrationSrc(id, 'light')`). Øverst står valget «Ingen».
  - Søket filtrerer på `name` og kategorinavn, uten å skille store og små bokstaver.
- **Vær, avganger og julekalender** er de samme feltene som i dag. De får elementet og `onChange` i stedet for draft og `update`. `AdventResults` vises inne i julekalenderens skjema.

- [ ] **Step 1: Implementer skjemaene** og koble dem inn i `ElementEditor`.
- [ ] **Step 2: Sjekk i nettleseren mot emulatoren:**
  - Legg til en tekstside «Fokustid» i Toppen, med onsdag og torsdag 12:00–14:00 og en illustrasjon.
  - Endre jul til 20.11–06.01.
  - Lagre og last siden på nytt. Forventet: alt står som lagret.
  - Åpne `/t/bergen-3` i en annen fane. Forventet: tekstsiden roterer i toppen når klokken er innenfor tiden. Utenfor tiden kan du teste ved å sette tiden til nå.
- [ ] **Step 3: Kjør bygg, tester og regeltester.** Kjør `yarn build && yarn test && yarn test:rules`. Forventet: OK.
- [ ] **Step 4: Commit.** `git commit -m "Admin: skjema for velkomstbilde, årstider, tekstside og illustrasjoner"`

---

### Task 11: Verifisering og dokumentasjon

**Files:**
- Modify: `README.md` (seksjonene «Hva tavla viser», «Moduler», «Ruter» og admin)

- [ ] **Step 1: Sjekk på høykant (1080×1920) mot emulatoren,** med `resize_window` i nettleserpanelet. Tre tavler:
  1. **Gammelt Bergen-dokument, ikke lagret:** samme bilde som `main`. Ta skjermbilde av begge og sammenlign.
  2. **Samme tavle lagret fra ny admin:** samme bilde. Les dokumentet i emulator-UI-et: `carousel` og `middle` er som før, og `screen` er der.
  3. **Teamskjerm:** toppen har velkomstbilde og en tekstside med illustrasjon, midten har vær og to tekstsider, og bunnen har vær. Forventet:
     - Toppfeltet holder samme høyde når sliden bytter.
     - Meldinger vises over tekstsiden.
     - Når alle elementene i toppen er utenfor tiden, står meldingen alene øverst.
- [ ] **Step 2: Sjekk liggende skjerm (1920×1080)** for tavle 3. Forventet: ingenting flyter utenfor skjermen, og ingen tekst kuttes midt i en linje.
- [ ] **Step 3: Oppdater README** med `screen`-modellen, visningstider, årstider, tekstsiden, illustrasjonssynken og den nye admin-siden. Skriv at den gamle formen dobbeltskrives til alle skjermer er lastet på nytt.
- [ ] **Step 4: Kjør full sjekk.** Kjør `yarn test && yarn test:rules && yarn build`. Forventet: alt OK.
- [ ] **Step 5: Commit.** `git commit -m "README: skjermmodell, visningstider og ny admin"`
