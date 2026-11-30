# Julekalender-quiz Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gjøre julekalender-modulen til en quiz: svaralternativer per luke, QR-kode på skjermen til en svarside for mobil med Entur-innlogging, tidslåst fasit, poeng og vektet trekning i admin.

**Architecture:** Spørsmål og alternativer bor i tavle-dokumentet (offentlig). Fasit bor i `adventKeys` (lesbar for alle først etter at luka er stengt) og svar i `adventAnswers` (ett dokument per person per dag, ID-en håndhever «bare ett svar»). Alle kontroller ligger i `firestore.rules`; poeng og trekning regnes ut i admin-klienten av rene funksjoner.

**Tech Stack:** React 19, Vite 8, Firebase 12 (Firestore + Auth), `@entur/*` designsystem (forrige major), `qrcode-generator@2.0.4`, `node --test`, `@firebase/rules-unit-testing`.

**Spec:** `docs/superpowers/specs/2026-11-30-julekalender-quiz-design.md`

## Global Constraints

- Kiosken kjører Tizen med Chromium 85: ingen `aspect-ratio`, `inset`, `:where()`, `@layer`, `Object.hasOwn`, `.at(`, `structuredClone`, `.findLast(` m.fl. `src/browserBaseline.test.mjs` skal passere.
- Dato på tavla og svarsiden fra `networkNow()` (`src/time/networkClock.js`), aldri `new Date()` alene.
- Luker: alltid 24; tekst maks 140 tegn; 0 eller 2–4 alternativer; hvert alternativ maks 40 tegn.
- Vindu per luke: `opensAt` = dato 00:00 Europe/Oslo, `closesAt` = neste dato 00:00 Europe/Oslo. Regnet med tidssone, ikke hardkodet +1.
- Dokument-ID-er: `adventKeys/{boardId}_{YYYY-MM-DD}`, `adventAnswers/{boardId}_{YYYY-MM-DD}_{email}` (email lowercased).
- Fasiten skrives aldri til tavle-dokumentet.
- Ny logikk uten JSX/Firebase-import i `.js`/`.mjs`-filer, slik at `node --test` dekker den (`node --test` globber ikke `.jsx`).
- UI-tekst og kodekommentarer på norsk, i samme stil som resten av repoet (kommentarer forklarer *hvorfor*).
- Ny avhengighet: `yarn add qrcode-generator@2.0.4 --ignore-engines` (repoet krever `--ignore-engines`).
- Etter en ny worktree: kjør `yarn install --ignore-engines` først — tomt `node_modules` gir misvisende testfeil.

## Review Focus

1. **Midnatt:** Et svar sendt i det luka stenger (`request.time >= closesAt`) skal avvises av reglene, og svarsiden skal vise «Luka stengte ved midnatt» i stedet for en generisk feil. → Task 3 (regeltest) og Task 6 (feilmelding).
2. **Kiosken leser dagens fasit før den er lov:** Uinnlogget lesing av en åpen lukes fasit avvises; kalenderen skal da bare la være å vise «Gårsdagens svar», ikke krasje eller logge i loop. → Task 3 (regeltest), Task 5 (feil gir `null`).
3. **Luke gjort om fra quiz til tekst:** Fasiten slettes; svar som finnes for den datoen skal gi 0 poeng, ikke krasje. → Task 2 (scoringstest), Task 4 (sletting i batch).
4. **Gammelt fase 0-dokument uten `year` og med strenger i `doors`:** Skal vise samme tekst og regne datoer fra inneværende år. → Task 1.
5. **Dobbelt innsending (to faner/to trykk):** Andre `create` på samme ID avvises; svarsiden skal da hente og vise det lagrede svaret. → Task 3 (regeltest), Task 6.

---

## File Structure

| Fil | Ansvar |
|---|---|
| `src/boards/advent.js` (endres) | Lukemodell `{ text, options }`, normalisering, dato og vindu per luke (Europe/Oslo), rutenett |
| `src/boards/boardConfig.js` (endres) | `advent`-modulen får `year` |
| `src/boards/boardDraft.js` (endres) | Draft-luker med `correct`, `adventYear`, `adventKeysFrom` |
| `src/boards/boardValidation.js` (endres) | Validering av alternativer og fasit |
| `src/quiz/quizModel.js` (ny) | ID-er, deltakernavn, poengutregning, vektet trekning, sikker tilfeldighet |
| `src/quiz/quizRepository.js` (ny) | All Firestore-I/O for fasit og svar |
| `src/boards/boardsRepository.js` (endres) | Lagring av tavle + fasiter i én batch |
| `firestore.rules`, `firestore.rules.spec.mjs` (endres) | `adventKeys` og `adventAnswers` |
| `src/components/QrCode.jsx` (ny) | QR som SVG |
| `src/components/AdventCalendar.jsx` (endres) | Quizluke med alternativer, QR og gårsdagens svar |
| `src/routing/parseRoute.js`, `src/main.jsx` (endres) | Rute `/q/<boardId>` |
| `src/quiz/QuizPage.jsx`, `src/quiz/QuizBody.jsx` (ny) | Svarsiden: innloggingsport og selve skjemaet |
| `src/admin/AdventDoorsField.jsx` (ny), `src/admin/CarouselSection.jsx`, `src/admin/BoardConfigForm.jsx` (endres) | Admin-skjema for spørsmål/alternativer/fasit |
| `src/admin/AdventResults.jsx` (ny), `src/admin/BoardAdmin.jsx` (endres) | Poengliste og trekning |
| `README.md` | Quizen, samlingene og personvern |

---

### Task 1: Lukemodell med alternativer, år og vindu

**Files:**
- Modify: `src/boards/advent.js`, `src/boards/boardConfig.js`, `src/boards/boardDraft.js`, `src/components/AdventCalendar.jsx`, `src/admin/CarouselSection.jsx`, `src/admin/BoardConfigForm.jsx`
- Test: `src/boards/advent.test.mjs`, `src/boards/boardConfig.test.mjs`, `src/boards/boardDraft.test.mjs`

**Interfaces:**
- Produces (i `advent.js`):
  - `ADVENT_OPTION_MAX_LENGTH = 40`, `ADVENT_MAX_OPTIONS = 4`, `ADVENT_MIN_OPTIONS = 2`
  - `normalizeDoors(value) -> Array<{ text: string, options: string[] }>` (24 stk.; streng → `{ text, options: [] }`; trimmer og kapper; færre enn 2 gyldige alternativer → `options: []`; mer enn 4 → de 4 første; tomme alternativer fjernes)
  - `isQuizDoor(door) -> boolean` (`options.length >= 2`)
  - `osloDateParts(date: Date) -> { year, month, day }` (month 1–12, i Europe/Oslo)
  - `adventDate(year: number, door: number) -> 'YYYY-MM-DD'` (desember)
  - `adventWindow(year: number, door: number) -> { opensAt: Date, closesAt: Date }`
  - `normalizeAdventYear(value) -> number | null` (heltall 2000–2100, ellers `null`)
- Produces (config): advent-modulen er `{ type: 'advent', year: number | null, doors: Door[] }`.
- Produces (draft): `draft.adventYear: string`, `draft.adventDoors: Array<{ text, options: string[], correct: number | null }>`; `configFrom` skriver `{ type: 'advent', year: Number(adventYear), doors: [{ text, options }] }` — aldri `correct`.

- [ ] **Step 1: Skriv de feilende testene**

I `advent.test.mjs`:

```js
it('gjør gamle strenger om til tekstluker', () => {
    assert.deepEqual(normalizeDoors(['Gløgg'])[0], { text: 'Gløgg', options: [] });
});
it('beholder 2–4 alternativer, trimmet og kappet', () => {
    const [door] = normalizeDoors([{ text: 'Q', options: [' 2006 ', '2010', '', 'x'.repeat(50), 'e', 'f'] }]);
    assert.deepEqual(door.options, ['2006', '2010', 'x'.repeat(40), 'e']);
});
it('gjør en luke med bare ett alternativ til tekstluke', () => {
    assert.deepEqual(normalizeDoors([{ text: 'Q', options: ['a'] }])[0].options, []);
});
it('regner vinduet fra midnatt til midnatt norsk tid', () => {
    const { opensAt, closesAt } = adventWindow(2026, 14);
    assert.equal(opensAt.toISOString(), '2026-12-13T23:00:00.000Z');
    assert.equal(closesAt.toISOString(), '2026-12-14T23:00:00.000Z');
});
it('lar luke 24 stenge ved midnatt til 1. juledag', () => {
    assert.equal(adventWindow(2026, 24).closesAt.toISOString(), '2026-12-24T23:00:00.000Z');
});
it('lager datoen med to sifre', () => {
    assert.equal(adventDate(2026, 3), '2026-12-03');
});
it('leser datoen i norsk tid, ikke UTC', () => {
    assert.deepEqual(osloDateParts(new Date('2026-12-13T23:30:00Z')), { year: 2026, month: 12, day: 14 });
});
it('godtar bare rimelige årstall', () => {
    assert.equal(normalizeAdventYear(2026), 2026);
    assert.equal(normalizeAdventYear('2026'), null);
    assert.equal(normalizeAdventYear(1899), null);
});
```

I `boardConfig.test.mjs`: en advent-modul uten `year` gir `year: null`; med `year: 2026` beholdes det; `doors[0]` fra `['Gløgg']` er `{ text: 'Gløgg', options: [] }`.
I `boardDraft.test.mjs`: `draftFrom` gir `adventDoors[i].correct === null` og `adventYear === '2026'` for en modul med `year: 2026` (og `''` uten); `configFrom` skriver ikke `correct` (`assert.equal('correct' in config.carousel.at(-1).doors[0], false)` — `.at` er lov i tester) og skriver `year: 2026`.
Oppdater eksisterende tester som forventer strenger i `doors`.

- [ ] **Step 2: Kjør og se dem feile**

Run: `npm test`
Expected: FAIL i de nye testene.

- [ ] **Step 3: Implementer i `advent.js`, `boardConfig.js`, `boardDraft.js`**

Oslo-midnatt: gjett `Date.UTC(y, 11, d)`, finn avviket for Europe/Oslo med `Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Oslo', hourCycle: 'h23', year/month/day/hour/minute: 'numeric' }).formatToParts`, trekk fra, og sjekk avviket på nytt i resultatet (sommertidsgrense). `osloDateParts` bruker samme formatter. `doorText` fra fase 0 går inn i den nye normaliseringen.

- [ ] **Step 4: Oppdater forbrukerne så oppførselen er uendret**

`AdventCalendar.jsx`: `doors[featured - 1].text`. `CarouselSection.jsx`: tekstfeltet leser/skriver `door.text`. `BoardConfigForm.jsx`: `onDoorChange(index, changes)` fletter `changes` inn i `adventDoors[index]`. `addCarouselModule(draft, 'advent')` setter `adventYear` til `String(networkNow().getFullYear())` om det er tomt — men `boardDraft.js` skal ikke importere klokka; send året inn: `addCarouselModule(draft, type, { year })`, og la `BoardConfigForm` sende `networkNow().getFullYear()`.

- [ ] **Step 5: Kjør alt**

Run: `npm test && npm run build`
Expected: alle pass, bygget OK.

- [ ] **Step 6: Commit**

```bash
git add src/boards src/components/AdventCalendar.jsx src/admin/CarouselSection.jsx src/admin/BoardConfigForm.jsx
git commit -m "Julekalender: luker med svaralternativer, år og vindu i norsk tid"
```

---

### Task 2: Poeng, trekning og ID-er

**Files:**
- Create: `src/quiz/quizModel.js`
- Test: `src/quiz/quizModel.test.mjs`

**Interfaces:**
- Consumes: ingenting fra andre tasks.
- Produces:
  - `adventKeyId(boardId, date) -> string`, `adventAnswerId(boardId, date, email) -> string` (email lowercased)
  - `participantName(user: { displayName?, email }) -> string` (displayName trimmet, ellers e-post)
  - `scoreParticipants(answers, keys, now: Date) -> Array<{ email, name, answered: number, points: number }>` — `answers: Array<{ email, name, date, choice }>`, `keys: Array<{ date, correct, closesAt: Date }>`; bare nøkler med `closesAt <= now` gir poeng; sortert på poeng synkende, så navn (`localeCompare` med `'nb'`)
  - `drawWinner(participants, randomInt: (n) => number) -> participant | null` — ett lodd per poeng; `null` når ingen har poeng
  - `secureRandomInt(n) -> number` — 0..n-1 med `crypto.getRandomValues` og forkasting av skjeve verdier

- [ ] **Step 1: Skriv de feilende testene**

```js
it('gir ett poeng per riktig svar på stengte luker', () => {
    const keys = [
        { date: '2026-12-01', correct: 1, closesAt: new Date('2026-12-01T23:00:00Z') },
        { date: '2026-12-02', correct: 0, closesAt: new Date('2026-12-02T23:00:00Z') },
    ];
    const answers = [
        { email: 'a@entur.org', name: 'A', date: '2026-12-01', choice: 1 },
        { email: 'a@entur.org', name: 'A', date: '2026-12-02', choice: 0 },
        { email: 'b@entur.org', name: 'B', date: '2026-12-01', choice: 2 },
    ];
    const result = scoreParticipants(answers, keys, new Date('2026-12-02T12:00:00Z'));
    assert.deepEqual(result.map((p) => [p.email, p.answered, p.points]), [['a@entur.org', 2, 1], ['b@entur.org', 1, 0]]);
});
it('gir null poeng for svar på en dato uten fasit', () => { /* svar 2026-12-05, ingen nøkkel → points 0, answered 1 */ });
it('trekker med ett lodd per poeng', () => {
    const people = [{ email: 'a', points: 1 }, { email: 'b', points: 3 }];
    assert.equal(drawWinner(people, () => 0).email, 'a');
    assert.equal(drawWinner(people, () => 1).email, 'b');
    assert.equal(drawWinner(people, () => 3).email, 'b');
});
it('trekker ingen når ingen har poeng', () => {
    assert.equal(drawWinner([{ email: 'a', points: 0 }], () => 0), null);
});
it('gir tall innenfor grensen', () => {
    for (let i = 0; i < 200; i += 1) { const n = secureRandomInt(7); assert.ok(n >= 0 && n < 7); }
});
it('lager ID-er med små bokstaver i e-posten', () => {
    assert.equal(adventAnswerId('bergen-3', '2026-12-01', 'Ola@Entur.org'), 'bergen-3_2026-12-01_ola@entur.org');
});
it('bruker e-posten når navnet mangler', () => {
    assert.equal(participantName({ email: 'ola@entur.org' }), 'ola@entur.org');
});
```

- [ ] **Step 2: Run** `node --test src/quiz/quizModel.test.mjs` — Expected: FAIL (modulen finnes ikke).
- [ ] **Step 3: Implementer `src/quiz/quizModel.js`** etter signaturene over. `secureRandomInt` bruker `globalThis.crypto.getRandomValues(new Uint32Array(1))` (finnes i Node 20+ og i nettleseren).
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git add src/quiz && git commit -m "Julekalender: poengutregning og vektet trekning"`

---

### Task 3: Firestore-regler for fasit og svar

**Files:**
- Modify: `firestore.rules`, `firestore.rules.spec.mjs`

**Interfaces:**
- Consumes: ID-formatene fra Global Constraints.
- Produces: samlingene `adventKeys` (felt `boardId, date, correct, opensAt, closesAt`) og `adventAnswers` (felt `boardId, date, email, name, choice, answeredAt`) med reglene under.

Regelinnhold (skriv som funksjoner i samme stil som resten av fila, med hvorfor-kommentarer):

- `match /adventKeys/{keyId}`
  - `read`: `isMember(resource.data.boardId) || request.time >= resource.data.closesAt`
  - `create, update`: `isMember(request.resource.data.boardId)` og `keyId == boardId + '_' + date`, `keys().hasOnly([...])`, `date.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')`, `correct is int && 0 <= correct < 4`, `opensAt is timestamp`, `closesAt is timestamp`, `closesAt > opensAt`
  - `delete`: `isMember(resource.data.boardId)`
- `match /adventAnswers/{answerId}`
  - `create`: `isEnturUser()`, `keys().hasOnly([...])`, `email == callerEmail()`, `answerId == boardId + '_' + date + '_' + callerEmail()`, `choice is int && 0 <= choice < 4`, `name is string && name.size() <= 100`, `answeredAt == request.time`, og med `key = get(/databases/$(database)/documents/adventKeys/$(boardId + '_' + date))`: `exists(...)`, `request.time >= key.data.opensAt`, `request.time < key.data.closesAt`
  - `read`: `isEnturUser() && (resource.data.email == callerEmail() || isMember(resource.data.boardId))`
  - `update, delete`: `false`

- [ ] **Step 1: Skriv de feilende regeltestene**

Hjelpere i spec-fila: `key(overrides)` med `opensAt: new Date(Date.now() - 3600e3)`, `closesAt: new Date(Date.now() + 3600e3)`, `boardId: 'bergen-3'`, `date: '2026-12-14'`, `correct: 1`; `answer(email, overrides)` med `answeredAt: serverTimestamp()`. Seed nøkkelen med regler av i `beforeEach` for `describe('adventAnswers')`.

Tester (`describe('adventKeys')`):
- medlem kan skrive og lese; ikke-medlem kan ikke skrive
- uinnlogget kan ikke lese en åpen luke (`closesAt` i framtida)
- uinnlogget kan lese en stengt luke (`closesAt` i fortida)
- avviser feil ID, `correct: 4`, ekstra felt

Tester (`describe('adventAnswers')`):
- Entur-bruker kan svare i eget navn mens luka er åpen
- kan ikke svare i en annens navn (`email` ≠ innlogget)
- kan ikke svare to ganger (andre `setDoc` på samme ID feiler)
- kan ikke svare etter `closesAt` (seed nøkkel med `closesAt` 1 sekund tilbake) eller før `opensAt`
- kan ikke svare uten fasit-dokument
- avviser `choice: 4`, `choice: '1'`, `answeredAt` satt av klienten, ekstra felt
- eieren og medlemmer kan lese; en annen Entur-bruker kan ikke
- medlem kan liste med `query(collection(db, 'adventAnswers'), where('boardId', '==', 'bergen-3'))`; eier kan liste med `where('email', '==', meg)`
- ingen kan oppdatere eller slette et svar

- [ ] **Step 2: Run** `npm run test:rules` — Expected: FAIL i de nye testene.
- [ ] **Step 3: Skriv reglene** i `firestore.rules`.
- [ ] **Step 4: Run** `npm run test:rules` — Expected: alle pass (inkludert de 55 eksisterende).
- [ ] **Step 5: Commit** `git add firestore.rules firestore.rules.spec.mjs && git commit -m "Regler for julekalenderens fasit og svar"`

---

### Task 4: Admin — alternativer, fasit og lagring i batch

**Files:**
- Create: `src/admin/AdventDoorsField.jsx`, `src/quiz/quizRepository.js`
- Modify: `src/boards/boardDraft.js`, `src/boards/boardValidation.js`, `src/boards/boardsRepository.js`, `src/admin/CarouselSection.jsx`, `src/admin/BoardConfigForm.jsx`
- Test: `src/boards/boardDraft.test.mjs`, `src/boards/boardValidation.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`adventWindow`, `adventDate`, `isQuizDoor`, limits), Task 2 (`adventKeyId`).
- Produces:
  - `adventKeysFrom(draft) -> { keys: Array<{ date, correct, opensAt: Date, closesAt: Date }>, removedDates: string[] }` i `boardDraft.js` (quizluker med `correct` → `keys`; øvrige luker → `removedDates`)
  - `isDoorLocked(year, door, now: Date) -> boolean` i `advent.js` (`now >= opensAt`)
  - `fetchAdventKeys(boardId) -> Promise<Array<{ date, correct, opensAt: Date, closesAt: Date }>>` i `quizRepository.js` (query `where('boardId', '==', boardId)`)
  - `saveBoardConfigWithAdventKeys(config, userEmail, { keys, removedDates }) -> Promise<void>` i `boardsRepository.js` — `writeBatch`: tavla som `saveBoardConfig` i dag (merge), `set` av hver nøkkel med `boardId` og ID fra `adventKeyId`, `delete` av hver `removedDates`

- [ ] **Step 1: Skriv de feilende testene**

Validering (`validateBoardInput`, nøkkel `errors.advent`, første feil vinner, meldinger):
- luke med 1 alternativ → `'Luke 3: legg inn minst 2 alternativer, eller fjern alle'`
- luke med tomt alternativ blant andre → `'Luke 3: alternativ 2 er tomt'`
- quizluke uten `correct` → `'Luke 3: velg riktig svar'`
- alternativ over 40 tegn → `'Luke 3: alternativ 1 kan være maks 40 tegn'`
- `adventYear` som ikke er et heltall 2000–2100 → `errors.adventYear = 'Skriv et årstall, for eksempel 2026'`

`adventKeysFrom`:
- en quizluke 14 med `correct: 1` og år 2026 gir én nøkkel med `date: '2026-12-14'`, `correct: 1`, og vinduet fra `adventWindow`
- de 23 andre lukene havner i `removedDates`

`isDoorLocked(2026, 14, new Date('2026-12-13T23:00:00Z'))` er `true`; ett millisekund før er `false`.

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implementer** `adventKeysFrom`, validering, `isDoorLocked`, `fetchAdventKeys`, `saveBoardConfigWithAdventKeys`.
- [ ] **Step 4: Skjemaet**

`AdventDoorsField.jsx` (erstatter lukefeltene i `CarouselSection`): per luke tekstfelt, liste med inntil 4 alternativfelt med «Legg til alternativ»/«Fjern», radioknapp for riktig svar, og når `isDoorLocked(...)`: alternativfeltene er `disabled` med hjelpetekst «Luka har åpnet — alternativene er låst. Riktig svar kan rettes.» Felt for år. Kompakt nok for 24 luker (f.eks. luker sammenfoldet til man klikker på dem — byggerens valg).

`BoardConfigForm.jsx`: når tavla har kalender, hent `fetchAdventKeys` ved montering og flett `correct` inn i `adventDoors`; hold «Lagre» deaktivert mens det lastes, og vis en feilboks om hentingen feiler (da må ikke lagring slette fasiter). Lagring bruker `saveBoardConfigWithAdventKeys` når kalenderen er med, ellers `saveBoardConfig` som i dag.

- [ ] **Step 5: Verifiser visuelt** med en midlertidig `admin-verify.html` + `.jsx` i repo-rota (se memory om admin-innlogging), mot emulatoren: legg inn alternativer, lagre, last på nytt, se at riktig svar står der og at tavle-dokumentet ikke inneholder `correct` (les det med `withSecurityRulesDisabled`). Slett verifiseringsfilene.
- [ ] **Step 6: Run** `npm test && npm run test:rules && npm run build` — Expected: PASS.
- [ ] **Step 7: Commit** `git commit -m "Admin: svaralternativer og fasit per luke, lagret tidslåst"`

---

### Task 5: Skjermen — quizluke med QR og gårsdagens svar

**Files:**
- Create: `src/components/QrCode.jsx`
- Modify: `package.json`/`yarn.lock` (ny avhengighet), `src/boards/advent.js` (`adventGrid`), `src/components/AdventCalendar.jsx`, `src/App.jsx`, `src/quiz/quizRepository.js`
- Test: `src/boards/advent.test.mjs`

**Interfaces:**
- Consumes: Task 1, Task 2 (`adventKeyId`).
- Produces:
  - `<QrCode value: string size: number />` — SVG, hvit bakgrunn og stille sone på 4 moduler, feilretting `'M'`
  - `fetchRevealedKey(boardId, date) -> Promise<{ correct } | null>` i `quizRepository.js` — `null` ved manglende dokument **og** ved avvist lesing; resultatet caches per ID i et `Map` på modulnivå (ikke feil — de prøves igjen neste dato)
  - `AdventCalendar` får prop `boardId` (fra `App.jsx`) og `year` (`module.year ?? osloDateParts(networkNow()).year`)

- [ ] **Step 1:** `yarn add qrcode-generator@2.0.4 --ignore-engines`. Les pakkens README i `node_modules` for API-et og bekreft at den ikke bruker noe utenfor Chromium 85.
- [ ] **Step 2: Test for rutenettet** hvis du endrer størrelsen på den store luka: for hver form `adventGrid` kan returnere, `cols * rows === 23 + span * span + ornaments`, `ornaments >= 0`, og den store luka ligger innenfor. Run `npm test` → FAIL før endringen.
- [ ] **Step 3: Implementer.** Quizluka viser: «Luke N» + dato, spørsmålet, alternativene merket A–D, QR-kode (≥ 150 px på 1920×1080 og på 1080×1920) som peker på `${window.location.origin}/q/${boardId}`, og «Gårsdagens svar: B) 2010» når `fetchRevealedKey` gir et svar for i går og gårsdagens luke var en quizluke. Hent gårsdagens fasit i en effekt som avhenger av datoen (streng), ikke av `doors`-objektet. Tekstluker er uendret.
- [ ] **Step 4: Verifiser visuelt** mot emulatoren, liggende og høykant, med `Date.now` patchet til 14. desember og et seedet `adventKeys`-dokument for 13. desember med `closesAt` i fortida. Skann QR-koden fra skjermbildet med telefonen, eller dekod den (f.eks. med `zbarimg` hvis tilgjengelig) og sjekk URL-en. Sjekk at en åpen luke uten lesbar fasit ikke gir feil i konsollen i loop.
- [ ] **Step 5: Run** `npm test && npm run build` — Expected: PASS, `browserBaseline` inkludert.
- [ ] **Step 6: Commit** `git commit -m "Julekalender på skjermen: quizluke med QR-kode og gårsdagens svar"`

---

### Task 6: Svarsiden `/q/<boardId>`

**Files:**
- Create: `src/quiz/QuizPage.jsx`, `src/quiz/QuizBody.jsx`
- Modify: `src/routing/parseRoute.js`, `src/main.jsx`, `src/quiz/quizRepository.js`
- Test: `src/routing/parseRoute.test.mjs`, `src/quiz/quizModel.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`normalizeDoors`, `isQuizDoor`, `osloDateParts`, `adventDate`, `adventWindow`), Task 2 (`adventAnswerId`, `participantName`, `scoreParticipants`), Task 5 (`fetchRevealedKey`), `fetchBoard`, `signIn`/`subscribeToUser` fra `src/admin/adminAuth.js`.
- Produces:
  - `parseRoute('/q/bergen-3') -> { kind: 'quiz', boardId: 'bergen-3' }` (samme slug-regex som tavla, tåler etterfølgende `/`)
  - `submitAnswer({ boardId, date, choice, user }) -> Promise<void>` og `fetchMyAnswers(boardId, email) -> Promise<Answer[]>` i `quizRepository.js`; `answeredAt: serverTimestamp()`
  - `quizStatus(board, now) -> { kind: 'before' | 'open' | 'textDoor' | 'after' | 'noCalendar', door?: number, date?: string }` i `quizModel.js` (ren funksjon, testet)
  - `QuizBody({ board, user, now })` — alt som vises når man er innlogget; `QuizPage({ boardId })` — innloggingsporten, lazy-lastet i `main.jsx` som admin

- [ ] **Step 1: Skriv de feilende testene**

`parseRoute`: `/q/bergen-3` og `/q/bergen-3/` gir quiz-ruten; `/q/Bergen 3` gir `notFound`.
`quizStatus`: 30. nov → `before`; 14. des med quizluke → `{ kind: 'open', door: 14, date: '2026-12-14' }`; 14. des med tekstluke → `textDoor`; 25. des → `after`; tavle uten kalender → `noCalendar`.

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implementer.** Tekster:
  - uinnlogget: «Logg inn med Entur-konto»
  - `before`: «Kalenderen åpner 1. desember.»; `textDoor`: «Ingen quiz i dag — se luka på skjermen.»; `after`: «Kalenderen er over. Trekningen skjer i romjula.»; `noCalendar`: «Denne tavla har ingen julekalender.»
  - etter svar: «Svaret ditt er registrert. Fasit i morgen.»
  - avvist fordi `now >= closesAt` (sjekk klokka når `permission-denied` kommer): «Luka stengte ved midnatt.»; ellers ved `permission-denied`: hent egne svar på nytt og vis det lagrede valget om det finnes (Review Focus 5), ellers «Kunne ikke lagre svaret. Prøv igjen.»
  - «Du har X poeng» fra `scoreParticipants` på egne svar og `fetchRevealedKey` for datoene de har svart på
- [ ] **Step 4: Verifiser visuelt** med en midlertidig `quiz-verify.html` + `.jsx` som monterer `QuizBody` med en falsk `user` mot emulatoren (popup-innlogging virker ikke i nettleserverktøyet), på 375×812. Sjekk åpen luke, allerede svart, og stengt luke. Slett filene.
- [ ] **Step 5: Run** `npm test && npm run test:rules && npm run build` — Expected: PASS.
- [ ] **Step 6: Commit** `git commit -m "Svarside for julekalender-quizen"`

---

### Task 7: Resultater og trekning i admin

**Files:**
- Create: `src/admin/AdventResults.jsx`
- Modify: `src/admin/BoardAdmin.jsx`, `src/quiz/quizRepository.js`

**Interfaces:**
- Consumes: Task 2 (`scoreParticipants`, `drawWinner`, `secureRandomInt`), Task 4 (`fetchAdventKeys`).
- Produces: `fetchAnswers(boardId) -> Promise<Answer[]>` (query `where('boardId', '==', boardId)`); `<AdventResults boardId />` vist i `BoardAdmin` når tavla har kalender-modulen.

- [ ] **Step 1: Implementer** en `FormSection` «Julekalender — resultater»: tabell (navn, e-post, svar, poeng) fra `scoreParticipants(answers, keys, networkNow())`, knapp «Trekk vinner» som viser «Vinneren er NAVN (X poeng)», og kan trykkes igjen. Ingen deltakere: «Ingen har svart ennå.» Ingen med poeng: knappen er deaktivert.
- [ ] **Step 2: Verifiser visuelt** via `admin-verify`-oppsettet med seedede svar og fasiter. Slett filene.
- [ ] **Step 3: Run** `npm test && npm run build` — Expected: PASS.
- [ ] **Step 4: Commit** `git commit -m "Admin: poengliste og trekning for julekalenderen"`

---

### Task 8: Dokumentasjon og sluttsjekk

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** Beskriv quizen under Julekalender, de to nye samlingene og reglene i korte trekk, ruten `/q/<tavle-id>` i rute-tabellen, og personvern: svarene inneholder navn og e-post, er bare lesbare for eieren og admin for tavla, og slettes manuelt etter trekningen.
- [ ] **Step 2: Run** `npm test && npm run test:rules && npm run build` — Expected: alt grønt.
- [ ] **Step 3:** Si fra til brukeren at svarsiden må testes på en ekte telefon (iOS Safari og Android Chrome) etter deploy, og at `firestore.rules` må deployes sammen med hostingen.
- [ ] **Step 4: Commit** `git commit -m "README: julekalender-quiz"`
