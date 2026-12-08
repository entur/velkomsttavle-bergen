# Rampenisse i skjermen: neste del av spøken

## Hva og hvorfor

Neste del av rampenisse-spøken i desember. Entur-videoen i toppen av tavla er
byttet ut med en video der rampenissen sitter fanget inne i skjermen og prøver
å fikse den med en skrutrekker. Rampenissen er dukka i bildet brukeren delte
(rød strikkegenser med snøkrystaller, grå filtbukse, rød lue, hvit krage), ikke
Vy-nissen fra Vy-drakta.

## Mål

- En sømløs loop-video med dukka fra bildet, klippet ut og animert som en
  papirdukke.
- Scenen: inne i skjermen sett bakfra. Mørkt, kretskort og kabler, glassrefleks
  foran. Entur-logoen henger skjevt i én skrue; nissen skrur, det gnistrer,
  logoen retter seg og glir skjev igjen. Av og til en glitch av den gamle
  Entur-videoen i bakgrunnen.
- 1920×432, 25 bilder/sek, ca. 8–10 sek, passer toppfeltet (100vw × 40vh på
  1080p) uten beskjæring.
- En avkrysning per tavle i admin, «Rampenisse i skjermen», som bytter
  toppvideoen. Av: tavla er som før.
- Mens rampenissen holder på, flimrer resten av tavla litt, som om den ikke
  virker helt (lagt til av brukeren underveis). Flimmeret følger videoen: tavla
  rykker når det gnistrer og når skjermen glitcher, og har en svak, ujevn
  grunnflimring ellers. Den skal fortsatt kunne leses.

## Ikke-mål

- Ekte bevegelse som gange eller ansiktsuttrykk. Kroppsdelene vipper og vris.
- Endringer i Firestore-reglene (samme begrunnelse som Vy-drakta).
- Noe samspill med Vy-drakta utover at begge kan stå på samtidig; drakta vinner
  toppfeltet da, fordi den har sitt eget ordmerke der.

## Tilnærminger

1. **Utklipp av bildet, animert som papirdukke (valgt).** Det blir ham, og
   loopen blir sømløs. Stive, stop-motion-aktige bevegelser.
2. **Tegnet nisse som ligner.** Friere bevegelse, men en tegning og ikke dukka.
3. **AI-generert video.** Kan se ekte ut, men verktøyet finnes ikke her, og
   sømløse looper er vanskelige.

## Design

- Videoen lages av et skript: scenen tegnes bilde for bilde i en hodeløs
  nettleser (canvas), og `ffmpeg` setter bildene sammen til H.264 MP4.
  Skriptet og utklippet ligger i `src/rampenisse/` sammen med resten av
  spøken, så videoen kan lages på nytt. Videoen ligger i `public/rampenisse/`.
- Feltet `rampenisseSkjerm` (bool) på tavla, normalisert og koblet inn på samme
  steder og med samme merker (`// rampenisse`) som `vyDrakt`, slik at
  oppryddingsoppskriften i `src/rampenisse/README.md` også dekker det.
- Toppfeltet bruker samme `LoopingVideo` som Entur-videoen.

## Gjenstår til den som bygger

- Hvor delene på dukka skjæres (arm med vott, hode) og hvordan hullene bak
  dekkes.
- Nøyaktig lengde og tempo, så lenge loopen er sømløs.
- Se videoen på tavla mot emulatoren med avkrysningen på og av.

## Endring etter første deploy: animert WebP på høykant

På Samsung-skjermen i Bergen ble toppfeltet bare mørk blått. Feilsøkingen viste
at skjermen (Tizen 6.5, Chromium 85) ikke spiller video i det hele tatt lenger.
Det gjelder også `entur.mp4` på den tomme testsiden `/videotest.html`
(tidsavbrudd på vanlig URL, også etter omstart og tømte nettleserdata). Det
har vart siden rundt 7. desember. Fila, Firebase-hodene og TLS-sertifikatet er
uendret, og skjermen har alltid stått på høykant. Årsaken til at skjermens
videoavspilling sluttet å virke, er ikke funnet.

Derfor, valgt av brukeren:

- Rampenissen er en **animert WebP** (`fanget.webp`) i et `<img>`, ikke en
  video. Bilder tegnes av nettleseren selv og virker på skjermen.
- Scenen er komponert for toppfeltet på **høykant, 1080×768**. Hele dukka
  sitter på skjermrammen nederst, og logoplata henger oppe til høyre. På en
  liggende skjerm vises den med `contain`, uten beskjæring.
- Flimmeret regnes fra klokka, fra bildet er lastet, siden et bilde ikke har
  noen `currentTime`.
