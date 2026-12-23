# Teamskjerm del 3 og 4: Looker-sider og driftsmeldinger – implementasjonsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Midten kan vise Looker-sider, og bunnstripa kan vise driftsmeldinger fra status.entur.org.

**Architecture:** To nye elementtyper, `looker` (midten) og `statuspage` (bunnen). Karusellen får slides som blir stående montert. Tolking, henting og tekst ligger i rene moduler i `src/looker/` og `src/statuspage/`. `App` eier pollingen, som for været. `MODEL_VERSION` økes til 3.

**Tech Stack:** Som del 2: React 19, Vite 8 (`chrome85`), Firestore, `@entur/*`, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-21-teamskjerm-driftsstatus-design.md`, «Del 3» og «Del 4».

## Undersøkt 23.12.

- `lookerstudio.google.com` svarer 301 til `datastudio.google.com`, også for `/embed/`. Innbyggingsadressen lages derfor på `datastudio.google.com`.
- `/embed/reporting/…` kan rammes inn. `/reporting/…` svarer `X-Frame-Options: DENY`.
- Rapporten «Produktdata – datakvalitet» har innbygging slått av. Eieren må slå den på.
- `summary.json` har CORS `*`, 34 komponenter i 6 grupper, og ti komponenter uten gruppe. Alle de siste 50 hendelsene og 50 vedlikeholdene har `components`, og det er enkeltkomponenter, aldri grupper. Lengste tittel er 68 tegn.
- Mange ekte hendelser har `impact: "none"`. De må vises likevel.

## Global Constraints

- Chromium 85: ingen nyere API-er eller CSS (`inset` er 87, `aspect-ratio` er 88).
- Tavla bygger aldri inn annet enn `https://datastudio.google.com/embed/reporting/…`.
- Kiosken laster seg aldri på nytt av seg selv. Alt må komme seg etter nettbrudd.
- Ukjent er aldri grønt. Farge står aldri alene.
- Norsk bokmål i admin-tonen. Skriv aldri til Firestore i produksjon.
- Oppførselen til de andre slidene i karusellen endres ikke.

## Review Focus

1. **Looker-tall som blir gamle.** En innebygd rapport henter ikke nye tall selv, og rammen blir stående i uker. Den lastes på nytt når den er skjult og eldre enn 30 minutter. Er den eneste slide, lastes den synlig. (Task 2)
2. **Nettet faller ut mens rammen laster.** Rammen viser nettleserens feilside. Den lastes på nytt når nettet kommer tilbake. (Task 2)
3. **En komponent er rød uten at det finnes en hendelse.** Stripa viser komponenten, ikke «Ingen driftsmeldinger». (Task 3)
4. **Svaret har uventet form**, for eksempel uten `incidents`. Det teller som ikke noe svar, ikke som grønt. (Task 3)
5. **En valgt komponent er slettet på status.entur.org.** Er alle borte, sier stripa det. Admin viser dem så de kan fjernes. (Task 3 og 5)

---

### Task 1: Modell, draft og validering for begge typene

**Files:**
- Create: `src/looker/lookerUrl.js`, `src/looker/lookerUrl.test.mjs`
- Modify: `src/boards/boardConfig.js`, `boardDraft.js`, `boardValidation.js` og testene deres, `firestore.rules.spec.mjs`

**Interfaces – produces:**
- `lookerEmbedUrl(value: unknown) -> string | null`
- `ELEMENT_TYPES.looker = { fields: ['middle'], multiple: true }`, element `{ name, url }`, `LOOKER_NAME_MAX_LENGTH = 60`
- `ELEMENT_TYPES.statuspage = { fields: ['bottom'], multiple: false }`, element `{ components: [{ id, name }] }`, `STATUSPAGE_COMPONENTS_MAX = 40`
- `MODEL_VERSION = 3`; etikettene «Looker-side» og «Driftsmeldinger»

- [ ] Tester for `lookerEmbedUrl`: begge vertene, med og uten `/page/`, `/u/0/`, `/embed/`, `/edit` og query gir `https://datastudio.google.com/embed/reporting/<id>[/page/<side>]`. `http:`, andre verter, `lookerstudio.google.com.evil.no`, brukernavn i adressen, `/s/<kort>` og tom tekst gir `null`.
- [ ] Tester for normaliseringen: `url` lagres som innbyggingsadresse, ugyldig faller bort, flere `looker` er lov, `statuspage` uten gyldige komponenter faller bort, duplikater av komponent-id slås sammen, de gamle feltene får ingen av typene.
- [ ] Tester for draft (rundtur, tomt element, oppsummering) og validering (`name`, `url`, `components`). En delingslenke (`/s/…`) får egen melding.
- [ ] Regeltest: en fane med versjon 2 avvises på en tavle med versjon 3. Reglene endres ikke.
- [ ] Implementer, kjør `yarn test`, commit.

### Task 2: Looker-sliden og karusellen

**Files:**
- Create: `src/looker/lookerReload.js`, `src/looker/lookerReload.test.mjs`, `src/components/LookerSlide.jsx`
- Modify: `src/components/Carousel.jsx`, `src/App.jsx`

**Interfaces:**
- Consumes: `lookerEmbedUrl` (via normaliseringen), `element.url`, `element.name`
- Produces: `shouldReload({ ageMs, hidden, alone }) -> boolean`, `LOOKER_MAX_AGE_MS = 30 * 60 * 1000`; en slide i `Carousel` kan ha `keepMounted: true` og `render({ active, alone })` i stedet for `node`

- [ ] Tester: ung ramme lastes ikke; gammel og skjult lastes; gammel og synlig lastes bare når den er alene.
- [ ] Karusellen holder `keepMounted`-slides montert i egne lag med `visibility: hidden`, så rammen beholder størrelsen. Vanlige slides monteres som før.
- [ ] `iframe` med `sandbox="allow-scripts allow-same-origin"`, så en rapport ikke kan navigere tavla bort. Ny `key` laster den på nytt. `online` laster på nytt.
- [ ] Commit.

### Task 3: Tolking og henting av driftsmeldinger

**Files:** Create `src/statuspage/statuspageSummary.js`, `statuspageMessages.js`, `statuspagePolling.js`, med tester

**Interfaces – produces:**
- `parseSummary(body) -> { components: [{ id, name, status, group }], notices: [{ id, title, status, impact, maintenance, startsAt, endsAt, componentIds }] } | null`
- `fetchSummary({ fetchImpl, timeoutMs }) -> Promise<summary | null>` (kaster aldri)
- `startStatuspagePolling({ onData, … }) -> stop`; `onData({ summary, contact })`, `contact: false` når det er gått 10 minutter uten svar
- `statuspageView({ data, components, now }) -> { state: 'checking'|'noContact'|'missing'|'clear'|'messages', text, messages: [{ id, severity: 'down'|'warning'|'maintenance', title, detail }] }`

- [ ] Tester for rekkefølgen: `critical`, `major`, `minor`, `none`, pågående vedlikehold, planlagt vedlikehold etter starttid.
- [ ] Tester: planlagt vises fra 24 timer før; «I dag kl. 23:00» / «I morgen kl. 01:00» i norsk tid; utløpt vedlikehold faller bort; komponent uten `operational` og uten melding gir egen melding; bare valgte komponenter teller.
- [ ] Tester for pollingen: feil beholder siste svar, `contact` blir `false` etter 10 minutter og `true` ved neste svar.
- [ ] Implementer, commit.

### Task 4: Stripa på tavla

**Files:** Create `src/components/StatuspageStripe.jsx`. Modify `BottomBand.jsx`, `App.jsx`, `HealthBadge.jsx`, `src/health/healthColors.js` med test

- [ ] To meldinger per visning. Er det flere, veksler stripa hvert 15. sekund med progress-bar, som værstripa.
- [ ] Vedlikehold får egen farge og eget symbol, med kontrasttest.
- [ ] Commit.

### Task 5: Admin

**Files:** Create `src/admin/screen/fields/LookerFields.jsx`, `StatuspageFields.jsx`. Modify `ElementEditor.jsx`, `admin.css`

- [ ] Looker: navn, adresse, hjelpetekst om innbygging og deling, og en lenke som åpner siden slik tavla viser den.
- [ ] Driftsmeldinger: avkrysningsbokser gruppert som på status.entur.org. Valgte som ikke finnes lenger, står i egen gruppe. Feiler hentingen, kan man prøve igjen, og de valgte beholdes.
- [ ] Commit.

### Task 6: Verifisering og dokumentasjon

- [ ] `yarn test`, `yarn test:rules`, `yarn build`.
- [ ] Mål i 1080×1920 og 1920×1080 på alle flatene: ingen meldinger, én, to, fem, lang tittel, uten kontakt.
- [ ] Karusell med to Looker-sider og en vanlig: rammene lastes én gang og beholder størrelsen.
- [ ] README og spec oppdateres. Commit.
