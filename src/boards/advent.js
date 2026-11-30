/**
 * Julekalenderen: hvilke luker som er åpne en gitt dag, og teksten bak hver.
 *
 * Uten JSX og uten Firebase-import, slik at datologikken kan testes med
 * `node --test`.
 *
 * Skjermen har ingen touch, så ingen åpner lukene selv. Datoen avgjør: luke 1
 * åpner 1. desember, luke 24 på julaften, og de forrige står åpne.
 */

export const ADVENT_DOOR_COUNT = 24;
export const ADVENT_TEXT_MAX_LENGTH = 140;

/**
 * Rekkefølgen lukene står i på skjermen, lest rad for rad. Den store luka tas
 * ut av lista og plasseres for seg; resten flyter rundt den (se `adventGrid`).
 *
 * Stokket med vilje, som på en ekte kalender: står de i rekkefølge, er det
 * ingenting å lete etter. Fast, ikke tilfeldig per visning — en luke som
 * flytter seg hver gang sliden kommer tilbake, er umulig å finne igjen.
 */
export const ADVENT_DOOR_LAYOUT = [
    7, 15, 2, 21, 11, 18, 4, 13,
    23, 1, 9, 16, 6, 24, 19, 10,
    14, 5, 20, 3, 12, 8, 22, 17,
];

/**
 * Luka som står stort, med innholdet inne i seg: dagens i desember, luke 1
 * før kalenderen har startet, og luke 24 etter julaften.
 */
export function featuredDoor(state) {
    if (state.phase === 'during') {
        return state.today;
    }
    return state.phase === 'before' ? 1 : ADVENT_DOOR_COUNT;
}

const GRID_GAP = 10;
const FEATURED_SPAN = 3;

/**
 * Rutenettet kalenderen tegnes i, regnet ut fra plassen den har.
 *
 * Lukene er kvadratiske, og den store luka dekker 3 × 3 ruter. Det gir
 * 23 + 9 = 32 ruter, som går opp i 8 × 4 på en liggende skjerm. På høykant
 * (skjermen i Bergen) er 8 kolonner for smalt, så der er det 6 × 6 — og de fire
 * rutene som blir til overs, får pynt i stedet for luker.
 *
 * Rutestørrelsen regnes i piksler her og ikke med CSS `aspect-ratio`: den kom
 * i Chromium 88, og Tizen-skjermen kjører 85.
 */
export function adventGrid(width, height) {
    const landscape = width >= height * 1.3;
    const cols = landscape ? 8 : 6;
    const rows = landscape ? 4 : 6;
    const cell = Math.max(0, Math.floor(Math.min(
        (width - (cols - 1) * GRID_GAP) / cols,
        (height - (rows - 1) * GRID_GAP) / rows,
    )));
    return {
        cols,
        rows,
        cell,
        gap: GRID_GAP,
        span: FEATURED_SPAN,
        featuredColumn: landscape ? 3 : 2,
        featuredRow: landscape ? 1 : 2,
        ornaments: cols * rows - (ADVENT_DOOR_COUNT - 1) - FEATURED_SPAN * FEATURED_SPAN,
    };
}

/**
 * Hvor kalenderen står en gitt dag.
 *
 * - `before`: før 1. desember. Alle luker lukket.
 * - `during`: 1.–24. desember. `today` er dagens luke; den og alle før er åpne.
 * - `after`: romjula og januar. Alle luker åpne.
 *
 * Januar regnes som `after`, ikke `before`: står modulen fortsatt på i
 * januar, er det fordi ingen har tatt den bort ennå, og da er en tom
 * kalender med elleve måneder til neste luke det rareste den kan vise.
 */
export function adventState(date) {
    const month = date.getMonth(); // 0 = januar, 11 = desember
    const day = date.getDate();
    if (month === 11 && day <= ADVENT_DOOR_COUNT) {
        return { phase: 'during', today: day, openedUpTo: day };
    }
    if (month === 11 || month === 0) {
        return { phase: 'after', today: null, openedUpTo: ADVENT_DOOR_COUNT };
    }
    return { phase: 'before', today: null, openedUpTo: 0 };
}

/**
 * Lukene som en liste med nøyaktig 24 tekster, der indeks 0 er luke 1.
 *
 * Firestore-reglene kan ikke iterere over en liste, så dette er vernet mot et
 * dokument skrevet for hånd: for kort fylles ut, for langt kappes, og alt som
 * ikke er tekst blir tomt.
 */
export function normalizeDoors(value) {
    const list = Array.isArray(value) ? value : [];
    const doors = [];
    for (let index = 0; index < ADVENT_DOOR_COUNT; index += 1) {
        const text = doorText(list[index]);
        doors.push(text.trim().slice(0, ADVENT_TEXT_MAX_LENGTH));
    }
    return doors;
}

/**
 * Teksten i én luke, enten den er lagret som streng eller som `{ text, ... }`.
 *
 * Objektformen er quizens (se docs/superpowers/specs/2026-11-30-julekalender-
 * quiz-design.md), som ikke er bygd ennå. Den leses allerede her fordi
 * skjermen i resepsjonen aldri laster seg på nytt av seg selv: en tavle som
 * kjører denne versjonen, må vise teksten — ikke en tom kalender — den dagen
 * noen lagrer luker i den nye formen.
 */
function doorText(door) {
    if (typeof door === 'string') {
        return door;
    }
    if (door && typeof door.text === 'string') {
        return door.text;
    }
    return '';
}
