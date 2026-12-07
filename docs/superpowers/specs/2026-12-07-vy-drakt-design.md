# Vy-drakt: rampenisse-spøk på tavla

## Hva og hvorfor

En rampenisse-spøk: én dag i desember skal velkomsttavla på kontoret se ut som
om den er laget av Vy. Det er intern skjerm, én dag, så rettigheter til Vy sin
profil er ikke et tema. Admin for tavla slår drakta av og på.

Den skal være **lett å rydde bort** etterpå. Det styrer det meste under.

## Mål

- En bryter i admin per tavle: «Vy-drakt (rampenisse)».
- Når den er på:
  - Flatene i alle fire feltene får Vy-farger i stedet for de valgte
    Entur-flatene.
  - Toppen viser et «entur»-ordmerke tegnet i Vy-logoens stil, og ikke
    Entur-videoen (den ville avslørt spøken).
  - Ansatt-illustrasjonen byttes med en juleillustrasjon i Vy-stil:
    konduktørnisse i Vy-uniform, samme plass og størrelse som i dag.
  - Teksten bruker Vy sin font.
  - Overskriften er «Velkommen om bord».
- Når den er av: tavla er piksel for piksel som før.

## Ikke-mål

- Ekte Spor-komponenter (`@vygruppen/spor-react`). Det ville betydd å skrive om
  tavla for én dag.
- Endre linjemerkene i avgangstavla. De er reisedata, ikke pynt.
- Noe i Firestore-reglene (se under).

## Tilnærminger

1. **Drakt oppå tavla (valgt).** En egen palett, logo, illustrasjon og font som
   byttes inn på de stedene tavla allerede henter dem fra. Alt nytt ligger i én
   mappe.
2. **Ekte Spor.** Bygget på et annet komponentbibliotek. Mye arbeid, og ikke til
   å rydde bort med ett slett. Forkastet.
3. **Bare CSS-overstyring.** Holder ikke: fargene kommer fra JS-paletten, ikke
   CSS, og logo/illustrasjon er bildefiler valgt i JS. Brukes bare for fonten.

## Design

- **Alt nytt i `src/rampenisse/` og `public/rampenisse/`**: Vy-palett,
  fontoppsett, ordmerket, juleillustrasjonen (SVG) og admin-avkrysningen.
  Ordmerket er «entur» satt i Vy Display som tekst, ikke et bilde: en SVG i
  `<img>` kan ikke laste webfonter.
  En `README.md` i mappa lister nøyaktig hva som må fjernes.
- **Feltet `vyDrakt` (bool) på tavla.** Normaliseres til `true` bare når verdien
  er nøyaktig `true`; alt annet er av.
- **Ingen endring i `firestore.rules`.** `isValidBoard` har ingen `hasOnly` på
  nøklene, så et ukjent felt slipper gjennom. Legger vi inn en klausul, må den
  bli stående for alltid av samme grunn som `christmas` (lagring skjer med merge,
  så feltet blir liggende på tavla). Uten klausul blir det ingenting igjen i
  reglene etter oppryddingen.
- **Koblingspunkter utenfor mappa**, hver på én linje eller ett lite blokk:
  - `boardConfig.js`: les `vyDrakt` i `normalizeBoardConfig`, skriv den i
    `toFirestoreBoard`.
  - `boardDraft.js`: til og fra utkastet.
  - Admin-skjemaet: vis avkrysningen.
  - `App.jsx`: når drakta er på, bytt palett, toppinnhold, illustrasjon og
    font.

## Gjenstår til den som bygger

- **Font:** Vy Sans og Vy Display lastes direkte fra `www.vy.no/styles/font/`
  (sjekket: de svarer med `Access-Control-Allow-Origin: *`). Laster de ikke,
  faller teksten tilbake til Entur-fonten.
- **Fargene:** Vy-grønn #00685E (mørk), #00957A, #B2DFD7 og #CCEAE4 (lyse).
  Hvilket felt får hvilken farge er byggerens valg, men kontrasten skal måles
  med samme test som `surfaces.js`.
- **Illustrasjonen:** samme strek og størrelse som `staff_*_christmas.svg`.
  Snøfallet i desember står som før.
- **Overskriften** blir «Velkommen om bord» mens drakta er på (bestemt av
  brukeren). Stedsnavnet faller da bort fra overskriften; Entur står fortsatt
  i ordmerket på toppen.
- Kjør tavla mot emulatoren og se den med drakta på og av før det er ferdig.

## Opprydding

Slett `src/rampenisse/` og `public/rampenisse/`, og fjern linjene som peker dit
(søk etter `rampenisse` og `vyDrakt`). Feltet blir liggende på tavla i Firestore,
men tavla leser det ikke lenger.
