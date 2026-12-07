/**
 * Vy-drakta: rampenisse-spøken der tavla later som den er laget av Vy.
 *
 * Hele spøken bor i denne mappa og i `public/rampenisse/`. Se README.md her
 * for hvordan den ryddes bort.
 *
 * Palettene har samme form som `surfacePalette()` i `boards/surfaces.js`, slik
 * at komponentene tar dem uten å vite om drakta. Kontrasten er målt i
 * `vyDrakt.test.mjs`.
 *
 * Karusellen er lys med vilje: Entur-gul avvikstekst er bare 4.37 mot
 * mørkegrønn, og avgangstavla står i karusellen.
 */
const MORKEGRONN = '#00685E';
const GRONN = '#00957A';
const LYSEGRONN = '#B2DFD7';
const MINT = '#CCEAE4';
const HVIT = '#FFFFFF';
const MORKEGRA = '#2B2B2C';

const DARK = { name: 'vy-morkegronn', mode: 'dark', background: MORKEGRONN, text: HVIT, accent: LYSEGRONN };

export function vyPalettes() {
    return {
        // Hvit, som bakgrunnen i Vy-logoen: da står båndet mørkt med en klar
        // grønn stripe, slik det gjør hos Vy.
        top: { name: 'vy-hvit', mode: 'light', background: HVIT, text: MORKEGRA, accent: GRONN },
        middle: { name: 'vy-mint', mode: 'light', background: MINT, text: MORKEGRA, accent: GRONN },
        carousel: { name: 'vy-hvit', mode: 'light', background: HVIT, text: MORKEGRA, accent: GRONN },
        bottom: DARK,
    };
}

export const VY_HEADING = 'Velkommen om bord';

/** «Julenisse» fra Vy sitt illustrasjonsbibliotek på design.vy.no, versjonen for lys bakgrunn. */
export const VY_STAFF_IMAGE = '/rampenisse/julenisse.svg';
