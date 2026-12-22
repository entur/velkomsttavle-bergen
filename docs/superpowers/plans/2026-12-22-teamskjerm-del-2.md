# Teamskjerm del 2: fast logo og driftsstatus – implementasjonsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entur-logoen står alltid i toppen, og toppen kan vise om teamets tjenester er oppe eller nede, ut fra helsesjekkene deres.

**Architecture:** Flaten og målingen i `TextSlide` trekkes ut i `SlideSurface`, og en felles `TopLogo` settes øverst på alle sider i toppfeltet. Driftsstatus er en ny elementtype, `status`. Henting, demping og tekst ligger i rene moduler i `src/health/`. `App` eier pollingen, som for været. Modellversjonen legges i `screen.rev`, så reglene kan avvise admin-faner fra før del 2.

**Tech Stack:** React 19, Vite 8 (`build.target: 'chrome85'`), Firebase JS SDK 12 (Firestore), `@entur/*` (Linje), `node --test`, `@firebase/rules-unit-testing` mot emulatoren.

**Spec:** `docs/superpowers/specs/2026-12-21-teamskjerm-driftsstatus-design.md`, «Del 2». Del 3 og 4 får egne planer.

## Global Constraints

- Skjermen er Samsung Tizen 6.5, Chromium 85. Ingen API-er nyere enn det (`src/browserBaseline.test.mjs` vokter). `AbortSignal.timeout` er for ny; bruk `AbortController` og en timer.
- En tavle med bare velkomstbildet i toppen skal se ut **nøyaktig som før**.
- Entur-logoen står øverst på alle sider i toppfeltet, med samme plass og størrelse. `logo.svg` på mørke flater, `logo-on-light.svg` på lyse. Tekstsider i midten har ingen logo.
- `status` kan bare stå i `top`, og bare én gang. 1–10 sjekker. Tittel maks 60 tegn (valgfri), navn maks 40 (påkrevd), adresse maks 300 og `https://`, uten brukernavn og passord.
- Polling hvert 60. sekund, timeout 10 sekunder, bare mens elementet har visningstid. Kallet har ingen egne headere, `credentials: 'omit'` og `cache: 'no-store'`.
- To feil på rad før en sjekk vises som «Nede», «Får ikke svar» eller «Ukjent». Ett godt svar gir «Oppe».
- Fra svaret brukes bare `status` og navnene på komponenter som ikke er `UP`. Ingenting annet vises, logges eller lagres.
- Farge står aldri alene: hver status har eget symbol og ord.
- Tekst er på norsk bokmål, i tonen admin har. Kiosken laster seg aldri på nytt av seg selv.
- Skriv aldri til Firestore i produksjon.

## Review Focus

1. **En admin-fane fra før del 2 lagrer** på en tavle med driftsstatus. Lagringen avvises, og elementet blir stående. Testes i Task 2.
2. **Skjermen mister nettet.** Alle sjekkene blir gule «får ikke svar», ikke røde, og går tilbake til «Oppe» uten reload. Testes i Task 5.
3. **Serveren svarer med hoder, men kroppen kommer aldri.** Timeouten gjelder også kroppen, så pollingen ikke henger for alltid. Testes i Task 4.
4. **Adressen svarer 200 med en HTML-side** (innlogging eller en app som svarer på alt). Den regnes som oppe, men «Test» i admin sier at svaret mangler status. Testes i Task 4 og 7.
5. **Fullt toppfelt:** logo, ett varsel og en full tekstside (60 + 280 tegn og illustrasjon), eller ti sjekker, i 42vh. Teksten er hel, og det som er nede, er synlig. Sjekkes i Task 1 og 8.

---

### Task 1: Logoen står alltid i toppen

**Files:**
- Create: `src/components/TopLogo.jsx`, `src/components/SlideSurface.jsx`, `src/components/topLogoSize.js`
- Test: `src/components/topLogoSize.test.mjs`
- Modify: `src/components/TopField.jsx`, `src/components/TextSlide.jsx`, `src/components/WelcomeScene.jsx`

**Interfaces:**
- Produces:
  - `topLogoSize.js`: `LOGO_AREA = '36vh'`, `COMPACT_LOGO_AREA = '9.2vh'`, `logoArea(compact: boolean) -> string`, `logoSrc(mode: 'dark'|'light') -> string`
  - `<TopLogo compact mode />`
  - `<SlideSurface palette above>{({ box, surface }) => node}</SlideSurface>`, der `box` og `surface` er `{ width, height }` i piksler. `box` er plassen under `above`, `surface` er hele flaten.

- [ ] **Step 1: Skriv testen som feiler**

```js
it('gir samme logoområde som velkomstbildet', () => {
    assert.equal(logoArea(false), '36vh');
    assert.equal(logoArea(true), '9.2vh');
});
it('velger logo etter flaten', () => {
    assert.equal(logoSrc('dark'), '/logo.svg');
    assert.equal(logoSrc('light'), '/logo-on-light.svg');
});
```

- [ ] **Step 2: Kjør** `node --test src/components/topLogoSize.test.mjs`. Forventet: FAIL, modulen finnes ikke.
- [ ] **Step 3: Lag `topLogoSize.js` og `TopLogo.jsx`.** `TopLogo` er logo-`div`-en fra `WelcomeScene` (samme stil, `maxHeight`/`maxWidth` 50 %, `alt="Entur"`). `WelcomeScene` bruker den med `mode="dark"`. Kompakt høyde går fra `22%` til `9.2vh`, som er 22 % av 42vh. Da er høyden den samme på alle sider, også der forelderen ikke har fast høyde.
- [ ] **Step 4: Trekk `SlideSurface` ut av `TextSlide`:** `Contrast`/`div`, bakgrunn, `above`, `ResizeObserver` og `ErrorBoundary` rundt innholdet. `TextSlide` bruker den.
  - Skriftstørrelsen regnes nå av korteste side av `surface`, ikke `box`. Ellers ville logoen gjort all tekst mindre. Illustrasjonen, `stacked` og `padding` regnes fortsatt av `box`. Tekstsider i midten har ingen `above`, så der er de to like og ingenting endres.
  - Hopp over den ekstra tilpasningen når `document.fonts.status === 'loaded'` ved montering. I dag tegnes illustrasjonen på nytt hver gang sliden kommer tilbake.
- [ ] **Step 5: Bruk logoen i `TopField`.**
  - Tekstsiden får `above` med `<TopLogo compact={fixedHeight} mode={palette.mode} />` og så `alertSlot`. Den gamle `paddingTop: '1.5rem'` faller bort, for luften ligger i logoområdet.
  - Uten elementer: en stripe med `topSurface` (`Contrast` når flaten er mørk), kompakt logo og varslene. Er midten også tom, fyller stripa skjermen (`flex: 1`).
  - Grenen for ett velkomstbilde alene endres ikke.
- [ ] **Step 6: Kjør** `yarn test && yarn build`. Forventet: alt passerer.
- [ ] **Step 7: Se på skjermen mot emulatoren** i 1080×1920:
  - Bare velkomstbilde: piksellikt med `origin/main`.
  - Velkomstbilde + tekstside: logoen står på samme piksler på begge.
  - Tekstside på `morkebla`, `hvit`, `dyp-rod` og `mint`: logoen er lesbar.
  - Full tekstside med illustrasjon og ett varsel: all tekst er synlig. Er den ikke det, senk `MIN_FIT` til det går, men ikke under 16 px brødtekst.
  - Ingen aktive elementer i toppen, med og uten varsel og med og uten midtfelt.
- [ ] **Step 8: Commit** `Kiosk: Entur-logoen står alltid i toppen`

---

### Task 2: Sperre mot admin-faner fra før del 2

**Files:**
- Modify: `src/boards/boardConfig.js` (`toFirestoreBoard`), `firestore.rules`
- Test: `src/boards/boardConfig.test.mjs`, `firestore.rules.spec.mjs`

**Interfaces:**
- Produces: `MODEL_VERSION = 2`, `newRevision() -> string` på formen `2-ab12cd34`. `toFirestoreBoard(config, userEmail, rev = newRevision())`.

`setDoc` med `merge: true` slår sammen nøstede felt. Et eget `screen.version` ville derfor stått igjen etter en gammel lagring. `rev` skrives på nytt av alle, også av del 1, så versjonen må ligge der.

- [ ] **Step 1: Skriv testene som feiler**

```js
// boardConfig.test.mjs
it('merker lagringen med modellversjonen', () => {
    assert.match(toFirestoreBoard(config, 'ola@entur.org').screen.rev, /^2-[a-z0-9]{8}$/);
});
```

  I `firestore.rules.spec.mjs`, `describe('admin-fane med eldre modellversjon')`. Alle lagringer er `setDoc(..., { merge: true })` som `ola@entur.org`, og tavla er lagret med `toFirestoreBoard(config, 'ola@entur.org', <rev>)`:

  | Test | Lagret `rev` | Ny `rev` | Forventet |
  |---|---|---|---|
  | avviser en fane fra del 1 | `2-aaaaaaaa` | `bbbbbbbb` | `assertFails` |
  | godtar samme versjon | `2-aaaaaaaa` | `2-bbbbbbbb` | `assertSucceeds` |
  | godtar første lagring fra del 2 | `aaaaaaaa` | `2-bbbbbbbb` | `assertSucceeds` |
  | godtar en senere versjon | `2-aaaaaaaa` | `10-bbbbbbbb` | `assertSucceeds` |
  | godtar del 2 på en tavle uten `screen` | – | `2-bbbbbbbb` | `assertSucceeds` |

- [ ] **Step 2: Kjør** `yarn test` og `yarn test:rules`. Forventet: FAIL på den første i hver fil.
- [ ] **Step 3: Implementer.** I reglene:

```
function modelVersion(d) {
  return d.keys().hasAny(['screen'])
    && d.screen.keys().hasAny(['rev'])
    && d.screen.rev is string
    && d.screen.rev.matches('^[0-9]+-[a-z0-9]+$')
    ? int(d.screen.rev.split('-')[0]) : 1;
}
function olderModel() {
  return modelVersion(request.resource.data) < modelVersion(resource.data);
}
```

  Legg `&& !olderModel()` til i `allow update` på `boards`, og forklar i en kommentar hvorfor versjonen ligger i `rev`.
- [ ] **Step 4: Kjør** `yarn test` og `yarn test:rules`. Forventet: PASS, også alle gamle `staleSave`-tester.
- [ ] **Step 5: Commit** `Regler: avvis lagring fra admin-faner med eldre skjermmodell`

---

### Task 3: Elementtypen `status` i modell, draft og validering

**Files:**
- Create: `src/health/healthUrl.js`, `src/health/healthUrl.test.mjs`
- Modify: `src/boards/boardConfig.js`, `src/boards/boardDraft.js`, `src/boards/boardValidation.js`
- Test: testfilene til de tre

**Interfaces:**
- Produces:
  - `healthUrl.js`: `HEALTH_URL_MAX_LENGTH = 300`, `isHealthUrl(value) -> boolean`
  - `boardConfig.js`: `STATUS_TITLE_MAX_LENGTH = 60`, `STATUS_NAME_MAX_LENGTH = 40`, `STATUS_CHECKS_MAX = 10`, `MODULE_LABELS.status = 'Driftsstatus'`
  - Element: `{ id, type: 'status', schedule, title: string, checks: [{ id, name, url }] }`
  - `boardDraft.js`: `newCheck() -> { id, name: '', url: '' }`. Draften har samme felt som elementet.

- [ ] **Step 1: Skriv testene som feiler**

  `isHealthUrl`: sann for `https://api.entur.io/products/actuator/health`. Usann for `http://api.entur.io/health`, `api.entur.io/health`, `https://ola:hemmelig@entur.io/health`, `javascript:alert(1)`, `''`, `null` og en adresse på 301 tegn.

  Modell (`normalizeBoardConfig`):
  - `status` i `top` beholdes. I `middle` faller det bort. Nummer to i `top` faller bort.
  - Sjekker uten navn eller gyldig adresse faller bort. Er ingen igjen, faller elementet bort.
  - 11 sjekker blir 10. To sjekker med samme id får ulike id-er.
  - `legacyFieldsFrom` gir det samme med og uten `status` i toppen.

  Draft: `configFrom(draftFrom(board))` er lik `board` med to sjekker. `addElement(draft, 'top', 'status')` gir tom tittel og én tom sjekk. `availableTypes(draft, 'top')` tilbyr ikke `status` når det finnes. `elementSummary` gir `1 tjeneste` og `3 tjenester`.

  Validering, med nøkler uten element-prefikset:

  | Feil | Nøkkel | Melding |
  |---|---|---|
  | Ingen sjekker | `checks` | `Legg til minst én tjeneste` |
  | Tomt navn | `check-<id>-name` | `Navn er påkrevd` |
  | Navn over 40 | `check-<id>-name` | `Navn kan være maks 40 tegn` |
  | Ugyldig adresse | `check-<id>-url` | `Skriv en adresse som starter med https://` |
  | Tittel over 60 | `title` | `Tittel kan være maks 60 tegn` |

- [ ] **Step 2: Kjør** `yarn test`. Forventet: FAIL på de nye.
- [ ] **Step 3: Implementer.** `isHealthUrl` bruker `new URL()` i `try`, og krever `protocol === 'https:'` og tom `username` og `password`. Sjekkene normaliseres med `ELEMENT_ID_PATTERN` og `uniqueId`, med et eget sett id-er per element.
- [ ] **Step 4: Kjør** `yarn test`. Forventet: PASS.
- [ ] **Step 5: Commit** `Skjermmodell: driftsstatus som element i toppen`

---

### Task 4: Hente og tolke én helsesjekk

**Files:**
- Create: `src/health/healthCheck.js`
- Test: `src/health/healthCheck.test.mjs`

**Interfaces:**
- Produces: `HEALTH_TIMEOUT_MS = 10000` og

```js
// Result: { state: 'up'|'down'|'unknown'|'unreachable', hasStatus: boolean, components: string[] }
classifyHealth({ httpStatus, body }) -> Result           // body: parset JSON, eller null
fetchHealth(url, { fetchImpl, timeoutMs, setTimer, clearTimer } = {}) -> Promise<Result>  // kaster aldri
```

- [ ] **Step 1: Skriv testene som feiler**

  | `httpStatus` | `body` | `state` | `hasStatus` | `components` |
  |---|---|---|---|---|
  | 200 | `{status:'UP'}` | up | true | `[]` |
  | 200 | `null` (HTML) | up | false | `[]` |
  | 200 | `{status:{indicator:'none'}}` | up | false | `[]` |
  | 200 | `{status:'DOWN'}` | down | true | `[]` |
  | 503 | `{status:'DOWN',components:{db:{status:'DOWN'},ping:{status:'UP'}}}` | down | true | `['db']` |
  | 503 | `null` | down | false | `[]` |
  | 500 | `{status:'OUT_OF_SERVICE'}` | down | true | `[]` |
  | 200 | `{status:'UNKNOWN'}` | unknown | true | `[]` |
  | 502 | `null` | unknown | false | `[]` |
  | 404 | `{status:'UP'}` | unknown | true | `[]` |

  `fetchHealth`:
  - `fetch` avviser: `unreachable`.
  - `fetch` svarer aldri: `unreachable` når timeren går, og signalet er avbrutt.
  - `text()` svarer aldri: `unreachable` når timeren går.
  - Svaret er HTML: `up`, `hasStatus: false`.
  - Kallet har `{ cache: 'no-store', credentials: 'omit', signal }` og ingen `headers`.
  - Timeren ryddes etter et godt svar.

- [ ] **Step 2: Kjør** `node --test src/health/healthCheck.test.mjs`. Forventet: FAIL.
- [ ] **Step 3: Implementer.** Les kroppen med `text()` og parse i en egen `try`, så ugyldig JSON ikke blir «får ikke svar». Kjør hele hentingen i `Promise.race` mot timeren, så den også løses når en `fetch` ikke bryr seg om avbruddet. Logg aldri kroppen.
- [ ] **Step 4: Kjør** testen igjen. Forventet: PASS.
- [ ] **Step 5: Commit** `Helsesjekk: henting og tolking av ett svar`

---

### Task 5: Demping, polling og teksten på skjermen

**Files:**
- Create: `src/health/healthState.js`, `src/health/healthPolling.js`, `src/health/healthView.js`
- Test: `src/health/healthState.test.mjs`, `src/health/healthPolling.test.mjs`, `src/health/healthView.test.mjs`

**Interfaces:**
- Consumes: `Result` og `fetchHealth` (Task 4), `osloClock` og `osloDateParts`, `networkNow`.
- Produces:

```js
// State: { state: 'checking'|'up'|'down'|'unknown'|'unreachable', since: Date|null,
//          checkedAt: Date|null, components: string[], run: { kind, since: Date, count: number }|null }
CHECKING                                   // starttilstanden
nextHealthState(previous, result, now) -> State
startHealthPolling({ urls, onData, fetchHealth, now, intervalMs = 60000, setTimer, clearTimer }) -> stop
                                           // onData({ [url]: State }) etter hver runde
healthView({ checks, states, now }) -> { tone: 'checking'|'up'|'down'|'warning', headline, checkedText, rows }
                                           // rows: [{ id, name, state, text, components }]
```

- [ ] **Step 1: Skriv testene som feiler**

  `nextHealthState`:
  - `CHECKING` + up: `up`.
  - up + down: fortsatt `up`. Enda en down: `down`, med `since` lik tidspunktet for den **første**.
  - up + down + unreachable: `unreachable`, med `since` lik tidspunktet for det siste svaret.
  - `CHECKING` + unreachable: fortsatt `checking`. En til: `unreachable`.
  - down + up: `up`, `run: null`, `components: []`.
  - down + down: `since` endres ikke, `components` oppdateres.

  `startHealthPolling`:
  - Henter med en gang, og så etter 60 000 ms.
  - To like adresser gir ett kall.
  - En runde der én sjekk feiler, gir likevel tilstanden til de andre.
  - Etter `stop()` kommer ingen `onData`, heller ikke fra et kall som er underveis.
  - Alle feiler to ganger og svarer så godt: `unreachable`, så `up`.

  `healthView` med tre sjekker:

  | Tilstander | `tone` | `headline` |
  |---|---|---|
  | alle up | up | `Alt i orden` |
  | én down | down | `1 av 3 tjenester er nede` |
  | én down, én unreachable | down | `1 av 3 tjenester er nede` |
  | én unreachable | warning | `Får ikke svar fra 1 av 3 tjenester` |
  | alle unreachable | warning | `Får ikke svar fra noen av tjenestene` |
  | én unknown | warning | `1 av 3 tjenester har ukjent status` |
  | én checking, resten up | checking | `Sjekker …` |
  | mangler i `states` | checking | `Sjekker …` |

  - Med bare én sjekk, `products-API`: `products-API er nede` og `Får ikke svar fra products-API`.
  - Rekkefølge: down, unreachable, unknown, checking, up. Ellers som i `checks`.
  - Radtekst: `Oppe`, `Nede siden kl. 13:47`, `Får ikke svar siden kl. 13:47`, `Ukjent siden kl. 13:47`, `Sjekker …`. Er `since` en annen dag i norsk tid: `Nede siden 21.12. kl. 13:47`.
  - `components` gir `['db','redis','kafka']` uendret og fem navn som `['db','redis','kafka','og 2 til']`.
  - `checkedText`: `Sjekket kl. 14:02`, av den nyeste `checkedAt`, eller `null`.

- [ ] **Step 2: Kjør** `node --test src/health/*.test.mjs`. Forventet: FAIL på de tre nye.
- [ ] **Step 3: Implementer** de tre modulene. Pollingen følger `startDeparturePolling` i `src/departures/enturDepartures.js`.
- [ ] **Step 4: Kjør** igjen. Forventet: PASS.
- [ ] **Step 5: Commit** `Helsesjekk: demping, polling og tekster`

---

### Task 6: Driftsstatus på skjermen

**Files:**
- Create: `src/components/StatusSlide.jsx`, `src/components/HealthBadge.jsx`, `src/health/healthColors.js`
- Test: `src/health/healthColors.test.mjs`
- Modify: `src/App.jsx`, `src/components/TopField.jsx`

**Interfaces:**
- Consumes: `SlideSurface`, `TopLogo` (Task 1), `healthView`, `startHealthPolling` (Task 5).
- Produces: `healthColors(state) -> { fill, symbol }`, `<HealthBadge state size ringColor />`, `<StatusSlide title checks states now palette above />`. `TopField` får `health` (`{ [url]: State }`) og `now`.

- [ ] **Step 1: Skriv testen som feiler:** for `up`, `down`, `unknown`, `unreachable` og `checking` er `contrast(symbol, fill) >= 3`.
- [ ] **Step 2: Implementer `healthColors`** med `@entur/tokens`: `semantic.fill.success.deep`, `semantic.fill.negative.deep`, `semantic.fill.warning.deep` (de to gule) og en grå. Symbolet er hvitt eller `colors.brand.blue`. Kjør testen. Forventet: PASS.
- [ ] **Step 3: Lag `HealthBadge`:** rund, med `fill` og en ring i `ringColor` (`palette.text`), som har minst 4,5 i kontrast mot alle flatene. Symboler fra `@entur/icons`: `CheckIcon` (up), `CloseIcon` (down), `ValidationExclamationIcon` (unreachable), `QuestionIcon` (unknown). `checking` har ingen.
- [ ] **Step 4: Lag `StatusSlide`:** tittelen (hvis den finnes), stort merke og `headline`, radene og `checkedText`. Mer enn fem rader gir to kolonner når sliden er bredere enn den er høy. Størrelsene regnes av `surface` som i `TextSlide`. Er det for høyt, klippes det nederst, der det som er oppe står.
- [ ] **Step 5: Koble til `App` og `TopField`.**
  - `App` finner elementet med `findElement(activeScreen(screen, now).top, 'status')`, og bruker `JSON.stringify` av adressene som avhengighet, eller `null`. Effekten nullstiller `health` og starter pollingen. Hooken står før de tidlige `return`-ene.
  - `TopField` legger `status` til i `TOP_TYPES`, med samme `above` som tekstsiden.
- [ ] **Step 6: Kjør** `yarn test && yarn build`. Forventet: PASS.
- [ ] **Step 7: Commit** `Kiosk: driftsstatus i toppfeltet`

---

### Task 7: Driftsstatus i admin

**Files:**
- Create: `src/admin/screen/fields/StatusFields.jsx`, `src/health/healthTestMessage.js`
- Test: `src/health/healthTestMessage.test.mjs`
- Modify: `src/admin/screen/ElementEditor.jsx`, `src/admin/admin.css`

**Interfaces:**
- Consumes: `newCheck`, `STATUS_*`, `isHealthUrl` (Task 3), `fetchHealth` (Task 4), `<HealthBadge>` (Task 6).
- Produces: `healthTestMessage(result) -> { variant: 'success'|'warning'|'negative', text }`

- [ ] **Step 1: Skriv testen som feiler**

  | Resultat | `variant` | `text` |
  |---|---|---|
  | up, `hasStatus` | success | `Oppe` |
  | up, uten status | warning | `Svarer, men svaret mangler status. Sjekk at adressen er helsesjekken.` |
  | down, `['db']` | negative | `Nede: db` |
  | down, `[]` | negative | `Nede` |
  | unknown | warning | `Svarer, men med ukjent status` |
  | unreachable | negative | `Svarer ikke til nettlesere (CORS eller nett)` |

- [ ] **Step 2: Implementer og kjør.** Forventet: PASS.
- [ ] **Step 3: Lag `StatusFields`:**
  - Tittel (valgfri). Per sjekk: «Navn», «Adresse», «Test», flytt opp, flytt ned og «Fjern». «Legg til tjeneste» til det er ti.
  - «Test» er av når adressen er ugyldig. Resultatet vises bare så lenge adressen er den som ble testet, også når et tregt svar kommer etter en endring.
  - Hjelpetekst: `Adressen må kunne leses fra en nettleser uten innlogging (CORS). Spring Boot-apper bak Apigee har ofte /actuator/health. Adressene kan leses av alle, så ikke bruk en adresse med nøkler i.`
  - Under «Test»: `Testen kjøres fra din nettleser. Skjermen står på et annet nett.`
  - `errors.checks` og feilene per sjekk vises ved feltene. Fokus flyttes etter legg til og fjern, som for elementkortene (`focusKeys.js`).
- [ ] **Step 4: Prøv mot emulatoren:** legg til driftsstatus med `https://api.entur.io/products/actuator/health`, trykk «Test» (`Oppe`), lagre, last på nytt og se at alt står der. Lagre med tom adresse og se at kortet får rød ramme.
- [ ] **Step 5: Kjør** `yarn test && yarn build`, og commit `Admin: skjema for driftsstatus med test av adressen`

---

### Task 8: Helhetlig kontroll og README

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Se på skjermen mot emulatoren**, 1080×1920 og 1920×1080. Bruk en midlertidig side med faste tilstander for det som ikke kan hentes ekte, og slett den etterpå:
  - Alt oppe, én nede med komponenter, alle uten svar, og første sekunder («Sjekker …»).
  - Ti sjekker på 40 tegn, to nede, med ett varsel: de to som er nede, er synlige.
  - Driftsstatus på alle ti flatene: merker og tekst er tydelige.
  - Velkomstbilde, tekstside og driftsstatus i karusell: logoen står i ro.
  - Slå av nettet i nettleseren i to runder og på igjen: gult, så «Alt i orden», uten reload.
  - Nettverksfanen: ett kall per adresse per minutt, og ingen når elementet er utenfor visningstiden.
- [ ] **Step 2: Oppdater README:** driftsstatus (hva den viser, de to feilene på rad, kravene til adressen og at adressene er offentlige), den faste logoen og versjonen i `screen.rev` under «Gamle admin-faner».
- [ ] **Step 3: Kjør** `yarn test && yarn test:rules && yarn build`. Forventet: PASS.
- [ ] **Step 4: Commit** `README: driftsstatus, fast logo og modellversjon`

---

## Før det tas i bruk

Sturle åpner `/skjermtest.html` på Samsung-skjermen. Viser helsesjekken `200 UP`, virker del 2 på kontornettet. Gjør den ikke det, må nettet på kontoret avklares. Koden er den samme.
