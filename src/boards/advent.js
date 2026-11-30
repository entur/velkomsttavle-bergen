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
export const ADVENT_OPTION_MAX_LENGTH = 40;
export const ADVENT_MIN_OPTIONS = 2;
export const ADVENT_MAX_OPTIONS = 4;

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
const FEATURED_SPAN = 4;

/**
 * Formene rutenettet kan ha. Alle går opp: 23 små luker + 4 × 4 for den store
 * + noen ruter pynt = kolonner × rader.
 */
const GRID_SHAPES = [
    { cols: 10, rows: 4 },
    { cols: 8, rows: 5 },
    { cols: 6, rows: 7 },
];

/**
 * Rutenettet kalenderen tegnes i, regnet ut fra plassen den har.
 *
 * Lukene er kvadratiske, og den store luka dekker 4 × 4 ruter — stor nok til
 * spørsmålet, alternativene og en QR-kode som kan skannes fra en meter unna.
 * Av formene over velges den som gir størst luke: 10 × 4 på en bred, lav
 * karusell, 8 × 5 på høykant (skjermen i Bergen). Rutene som blir til overs,
 * får pynt i stedet for luker.
 *
 * Rutestørrelsen regnes i piksler her og ikke med CSS `aspect-ratio`: den kom
 * i Chromium 88, og Tizen-skjermen kjører 85.
 */
export function adventGrid(width, height) {
    let best = null;
    for (const shape of GRID_SHAPES) {
        const cell = Math.max(0, Math.floor(Math.min(
            (width - (shape.cols - 1) * GRID_GAP) / shape.cols,
            (height - (shape.rows - 1) * GRID_GAP) / shape.rows,
        )));
        if (!best || cell > best.cell) {
            best = { ...shape, cell };
        }
    }
    const { cols, rows, cell } = best;
    return {
        cols,
        rows,
        cell,
        gap: GRID_GAP,
        span: FEATURED_SPAN,
        featuredColumn: Math.floor((cols - FEATURED_SPAN) / 2) + 1,
        featuredRow: Math.floor((rows - FEATURED_SPAN) / 2) + 1,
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
 * Lukene som en liste med nøyaktig 24 `{ text, options }`, der indeks 0 er luke 1.
 *
 * Firestore-reglene kan ikke iterere over en liste, så dette er vernet mot et
 * dokument skrevet for hånd: for kort fylles ut, for langt kappes, og alt som
 * ikke er tekst blir tomt.
 *
 * Fase 0 lagret lukene som strenger; de blir tekstluker uten alternativer.
 * En luke med færre enn to brukbare alternativer er heller ikke en quiz — et
 * spørsmål med ett svar er ikke et spørsmål — så da faller alternativene bort.
 */
export function normalizeDoors(value) {
    const list = Array.isArray(value) ? value : [];
    const doors = [];
    for (let index = 0; index < ADVENT_DOOR_COUNT; index += 1) {
        doors.push(normalizeDoor(list[index]));
    }
    return doors;
}

function normalizeDoor(door) {
    const text = doorText(door).trim().slice(0, ADVENT_TEXT_MAX_LENGTH);
    const options = (door && Array.isArray(door.options) ? door.options : [])
        .filter((option) => typeof option === 'string')
        .map((option) => option.trim().slice(0, ADVENT_OPTION_MAX_LENGTH))
        .filter((option) => option !== '')
        .slice(0, ADVENT_MAX_OPTIONS);
    return { text, options: options.length >= ADVENT_MIN_OPTIONS ? options : [] };
}

/**
 * Teksten i én luke, enten den er lagret som streng (fase 0) eller som
 * `{ text, options }`.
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

/** En luke med svaralternativer er en quizluke; uten er den en tekstluke. */
export function isQuizDoor(door) {
    return Boolean(door) && Array.isArray(door.options) && door.options.length >= ADVENT_MIN_OPTIONS;
}

/** Heltall 2000–2100, ellers `null` (og da gjelder inneværende år). */
export function normalizeAdventYear(value) {
    return Number.isInteger(value) && value >= 2000 && value <= 2100 ? value : null;
}

const OSLO = 'Europe/Oslo';

/**
 * Én formatter, laget første gang den trengs. `hourCycle: 'h23'` fordi
 * `hour12: false` gir «24» ved midnatt i enkelte motorer.
 */
let osloFormatter = null;

function osloParts(date) {
    if (!osloFormatter) {
        osloFormatter = new Intl.DateTimeFormat('en-US', {
            timeZone: OSLO,
            hourCycle: 'h23',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
        });
    }
    const parts = {};
    for (const part of osloFormatter.formatToParts(date)) {
        if (part.type !== 'literal') {
            parts[part.type] = Number(part.value);
        }
    }
    return parts;
}

/**
 * Datoen i Norge, uansett hvilken tidssone enheten står i. Svarsiden kjører på
 * telefoner, og en telefon på reise skal ikke svare på feil luke.
 */
export function osloDateParts(date) {
    const { year, month, day } = osloParts(date);
    return { year, month, day };
}

/** Hvor mange millisekunder Norge ligger foran UTC i et gitt øyeblikk. */
function osloOffsetMs(utcMs) {
    const p = osloParts(new Date(utcMs));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(utcMs / 60000) * 60000;
}

/**
 * Midnatt norsk tid for en dato. Avviket måles to ganger fordi det kan være
 * et annet på selve midnatt enn i gjetningen, rundt sommertidsskiftet.
 * Desember har ikke sommertid, men funksjonen skal ikke vite det.
 */
function osloMidnight(year, monthIndex, day) {
    const guess = Date.UTC(year, monthIndex, day);
    const first = guess - osloOffsetMs(guess);
    return new Date(guess - osloOffsetMs(first));
}

function pad(number) {
    return number < 10 ? `0${number}` : String(number);
}

/** `YYYY-MM-DD` for en luke i desember. Brukes i dokument-ID-ene. */
export function adventDate(year, door) {
    return `${year}-12-${pad(door)}`;
}

/**
 * Når en luke kan besvares: fra midnatt til midnatt norsk tid. Reglene
 * håndhever vinduet; her regnes det ut når admin lagrer fasiten.
 */
export function adventWindow(year, door) {
    return {
        opensAt: osloMidnight(year, 11, door),
        closesAt: osloMidnight(year, 11, door + 1),
    };
}

/**
 * Om alternativene til en luke er låst: fra det øyeblikket luka åpner.
 *
 * Svarene lagrer bare en indeks. Byttes rekkefølgen etter at noen har svart,
 * endrer det hva svarene deres betyr. Fasiten kan fortsatt rettes.
 */
export function isDoorLocked(year, door, now) {
    return now.getTime() >= adventWindow(year, door).opensAt.getTime();
}

/**
 * Luka fra i går, hvis det fantes en: fra 2. desember til og med 1. juledag.
 * Det er den skjermen viser fasiten til. Lokal tid, som `adventState`.
 */
export function yesterdayDoor(date) {
    const day = date.getDate();
    if (date.getMonth() !== 11 || day < 2 || day > ADVENT_DOOR_COUNT + 1) {
        return null;
    }
    return day - 1;
}
