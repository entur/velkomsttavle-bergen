# Rampenisse i skjermen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En loop-video der rampenissen (dukka fra bildet) sitter fanget i toppfeltet og skrur på en skjev Entur-logo, slått på per tavle i admin, med resten av tavla flimrende i takt.

**Architecture:** Scenen tegnes på et canvas av `renderFrame(t)` i en HTML-side. Et Node-skript styrer en hodeløs Chromium over DevTools-protokollen (Nodes innebygde `WebSocket`, ingen nye avhengigheter), henter hvert bilde og lar `ffmpeg` lage MP4. Tidslinjen (når det gnistrer og glitcher) ligger i én modul som både scenen og tavla leser, så flimmeret på tavla følger videoens `currentTime`.

**Tech Stack:** Canvas 2D, Node 26 (CDP via WebSocket), ffmpeg/libx264, React, node:test.

**Spec:** `docs/superpowers/specs/2026-12-08-rampenisse-i-skjermen-design.md`

## Global Constraints

- Video: 1920×432, 25 bilder/sek, H.264 yuv420p, `+faststart`, loop på 10 s (250 bilder), bilde 250 = bilde 0.
- Alt nytt i `src/rampenisse/` og `public/rampenisse/`; linjer utenfor merkes `// rampenisse` eller `// rampenisse: drakt` slik `cleanup.test.mjs` krever.
- Feltet heter `rampenisseSkjerm`, er `true` bare for nøyaktig `true`.
- Vy-drakta vinner toppfeltet når begge er på.
- Ingen endring i `firestore.rules`.

## Review Focus

- Begge bryterne på samtidig: Vy-ordmerket i toppen, ingen video, men flimmer likevel? Forventet: flimmer bare når videoen faktisk vises.
- Videoen laster ikke (Samsung-skjermen faller tilbake til vanlig src): flimmeret må ikke låse seg på — det følger `currentTime`, og ingen video betyr ingen sterk flimring.
- Tekst skal kunne leses gjennom flimmeret: laveste opasitet ≥ 0.55, rykk ≤ 6 px.
- Loop-skjøten: siste bilde må gå over i første uten hopp.
- Bryteren av: ingen `--flimmer`, ingen ekstra klasse, tavla som før.

---

### Task 1: Tidslinje (delt av scenen og tavla)

**Files:** Create `src/rampenisse/skjerm/tidslinje.js`, Test `src/rampenisse/skjerm/tidslinje.test.mjs`

**Interfaces:** Produces `LOOP_SECONDS = 10`, `FPS = 25`, `flimmerAt(t: number) => number` (0..1, periodisk i `LOOP_SECONDS`), `logoAngleAt(t) => number` (grader), `sparkBursts: {start, end}[]`, `glitchWindows: {start, end}[]`.

- [ ] Test: `flimmerAt(t) === flimmerAt(t + LOOP_SECONDS)` for t i 0..10 steg 0.13; alltid i [0,1]; > 0.6 midt i hvert glitch-vindu; < 0.25 utenfor gnister og glitch; `logoAngleAt(0) ≈ logoAngleAt(LOOP_SECONDS)` (±0.01).
- [ ] Implementer; kjør `node --test src/rampenisse/skjerm/`; commit.

### Task 2: Scenen og videoen

**Files:** Create `src/rampenisse/skjerm/scene.html`, `scene.js`, `lagVideo.mjs`, `rampenisse.webp` (bildet); Output `public/rampenisse/fanget.mp4`

- Utklipp i canvas: flomfyll fra kanten for piksler ≥ 248 i alle kanaler, myk kant. Delt i kropp og høyre arm (sett fra oss), arm roterer om skulderen. Skrutrekker tegnes som vektor i votten.
- Logoplate (`public/logo.svg` på Entur-marineblått) henger i høyre skrue; nissen holder venstre ende oppe og skrur. Gnister ved skruen i `sparkBursts`, glitch med stillbilde fra `entur.mp4` i `glitchWindows`.
- [ ] `node src/rampenisse/skjerm/lagVideo.mjs` lager videoen; se på kontaktark av bilder og sjekk loop-skjøten (bilde 249 → 0); commit skript + video.

### Task 3: Bryter, toppfelt og flimmer på tavla

**Files:** Modify `src/boards/boardConfig.js`, `boardDraft.js`, tester nederst i `boardConfig.test.mjs` og `boardDraft.test.mjs` (`describe('rampenisseSkjerm')`), `src/rampenisse/VyDraktField.jsx` (andre avkrysning), `src/App.jsx`, `src/rampenisse/cleanup.test.mjs`, `src/rampenisse/README.md`. Create `src/rampenisse/RampenisseTopBand.jsx`, `src/rampenisse/skjerm/flimmer.css`.

- [ ] Tester som for `vyDrakt` (mangler → false, ikke-true → false, true → true, skrives av `toFirestoreBoard`, rundtur i utkastet); se dem feile; koble feltet inn; se dem passe.
- [ ] `RampenisseTopBand({ onFlimmer })`: 100vw × 40vh, `LoopingVideo src="/rampenisse/fanget.mp4"`, rAF-løkke leser `video.currentTime` og melder `flimmerAt` når verdien endrer seg.
- [ ] `App.jsx`: `const skjerm = …` (`// rampenisse`); toppfeltet velger Vy → rampenisse → vanlig; rot-diven får klassen `rampenisse-skjerm` og `--flimmer`. CSS flimrer alt i `.rampenisse-skjerm` unntatt toppfeltet.
- [ ] Utvid `cleanup.test.mjs` med de nye navnene; oppdater README; `npm test` og `npm run build`; se tavla mot emulatoren; commit.
