/**
 * Oversettelsen mellom tavlas config og formen skjemaet jobber med, og
 * operasjonene skjemaet gjør på draften.
 *
 * Uten JSX og uten Firebase-import, slik at den kan testes med `node --test`.
 *
 * Draften speiler `screen`: tre felt med elementer, i rekkefølgen skjermen viser
 * dem. Hvert element har id, type, en visningstid i skjemaform og typens egne
 * felt. Feltene er på formen skjemaet trenger, ikke formen dokumentet har:
 * koordinater og årstall er strenger, og hilsenen er et valg med tre verdier.
 * `configFrom` gjør dem om igjen, og rundturen er tapsfri for alt i `screen`.
 */
import {
    ELEMENT_TYPES,
    FIELDS,
    FIELD_LIMITS,
    FLOORPLAN_PLANS,
    GREETING_AUTO,
    findElement,
    normalizeBoardConfig,
} from './boardConfig.js';
import { adventDate, adventWindow, isDoorLocked, isQuizDoor, normalizeDoors } from './advent.js';
import { newElementId } from './elementId.js';
import { normalizeDays } from './openingHours.js';
import { normalizeSchedule } from './schedule.js';
import { DEFAULT_SEASONS, SCENE_LABELS, normalizeSeasons, sceneAt } from './season.js';

export { newElementId };

/** Navnet på plantegningen i admin. Id-en er filnavnet fra synken. */
export const FLOORPLAN_LABELS = {
    'bergen-3': 'Bergen, 3. etasje',
};

/**
 * Config → draften skjemaet jobber med.
 *
 * `year` er inneværende år, og brukes bare når kalenderen ikke har lagret noe
 * år (tavler fra før quizen). Uten den ville «År» stå tomt og stoppe all
 * lagring, også av endringer som ikke har noe med kalenderen å gjøre.
 */
export function draftFrom(board, { year } = {}) {
    return {
        id: board.id,
        name: board.name,
        placeName: board.placeName,
        topKind: board.top.kind,
        topSurface: board.topSurface,
        middleSurface: board.middleSurface,
        carouselSurface: board.carouselSurface,
        bottomSurface: board.bottomSurface,
        screen: {
            top: board.screen.top.map((element) => elementDraftFrom(element, year)),
            middle: board.screen.middle.map((element) => elementDraftFrom(element, year)),
            bottom: board.screen.bottom.map((element) => elementDraftFrom(element, year)),
        },
    };
}

function elementDraftFrom(element, year) {
    const { id, type, schedule, ...fields } = element;
    return { id, type, schedule: scheduleDraftFrom(schedule), ...TO_DRAFT[type](fields, year) };
}

/**
 * Visningstiden i skjemaform: tomme strenger og en tom liste der dokumentet
 * ikke har noe. Periodene står som `MM-DD`, som i dokumentet. Admin viser og
 * tar imot `DD.MM`, men det er skjemafeltets sak.
 */
function scheduleDraftFrom(schedule) {
    const source = schedule || {};
    return {
        days: source.days ? source.days.slice() : [],
        timeFrom: source.time ? source.time.from : '',
        timeTo: source.time ? source.time.to : '',
        periodFrom: source.period ? source.period.from : '',
        periodTo: source.period ? source.period.to : '',
    };
}

const TO_DRAFT = {
    looker: (element) => ({ name: element.name, url: element.url }),
    statuspage: (element) => ({ components: element.components.map((component) => ({ ...component })) }),
    // Nye objekter, så skjemaet aldri endrer tavla det ble lastet fra.
    status: (element) => ({
        title: element.title,
        checks: element.checks.map((check) => ({ ...check })),
    }),
    welcome: (element) => ({
        greetingMode: greetingModeOf(element.greeting),
        greetingText: element.greeting !== null && element.greeting !== GREETING_AUTO ? element.greeting : '',
        openingHoursEnabled: element.openingHours !== null,
        // Sju dager også når åpningstidene er av, så skjemaet har noe å vise
        // når de slås på.
        days: normalizeDays(element.openingHours || []),
        showAnimal: element.showAnimal,
        seasons: copySeasons(element.seasons),
    }),
    text: (element) => ({
        title: element.title,
        body: element.body,
        illustration: element.illustration,
    }),
    // Koordinatene er strenger i skjemaet: et halvskrevet «60.» er ikke et
    // tall, og feltet skal ikke hoppe mens man skriver.
    weather: (element) => ({
        name: element.name,
        lat: String(element.lat),
        lng: String(element.lng),
    }),
    floorplan: (element) => ({ plan: element.plan }),
    departures: (element) => ({
        stopPlaceId: element.stopPlaceId,
        stopPlaceName: element.stopPlaceName,
    }),
    advent: (element, year) => ({
        year: adventYearFrom(element.year, year),
        // `correct` er fasiten. Den ligger aldri i tavle-dokumentet, så her er
        // den alltid null; skjemaet fyller den inn fra `adventKeys` etterpå.
        //
        // `savedOptionCount` er hvor mange alternativer luka hadde da skjemaet
        // ble lastet. Bare de er låst når luka har åpnet: nye alternativer
        // bakerst endrer ikke hva lagrede svar betyr.
        doors: element.doors.map((door) => ({
            text: door.text,
            options: door.options.slice(),
            correct: null,
            savedOptionCount: door.options.length,
        })),
    }),
};

function greetingModeOf(greeting) {
    if (greeting === null) {
        return 'none';
    }
    return greeting === GREETING_AUTO ? 'auto' : 'text';
}

function adventYearFrom(stored, year) {
    if (stored !== null) {
        return String(stored);
    }
    return year === undefined ? '' : String(year);
}

/** Nye objekter, så skjemaet kan endre en årstid uten å røre standarden. */
function copySeasons(seasons) {
    const result = {};
    for (const scene of Object.keys(seasons)) {
        result[scene] = { from: seasons[scene].from, to: seasons[scene].to };
    }
    return result;
}

/**
 * Draften → config, slik repositoryet vil ha den.
 *
 * Skjermen bygges rett fra elementene, og normaliseringen kjøres på resultatet.
 * Den gjør det samme som når tavla leser dokumentet, så det som lagres er
 * nøyaktig det skjermen vil vise. De gamle feltene avledes av
 * `toFirestoreBoard` ved lagring.
 */
export function configFrom(draft) {
    return normalizeBoardConfig(draft.id, {
        name: trimmed(draft.name),
        placeName: trimmed(draft.placeName),
        topSurface: draft.topSurface,
        middleSurface: draft.middleSurface,
        top: { kind: draft.topKind },
        carouselSurface: draft.carouselSurface,
        bottomSurface: draft.bottomSurface,
        screen: {
            top: draft.screen.top.map(elementFrom),
            middle: draft.screen.middle.map(elementFrom),
            bottom: draft.screen.bottom.map(elementFrom),
        },
    });
}

function elementFrom(element) {
    const { id, type, schedule, ...fields } = element;
    return { id, type, schedule: scheduleFromDraft(schedule), ...FROM_DRAFT[type](fields) };
}

/**
 * Visningstiden i skjemaform → visningstiden i dokumentet, eller `null` for
 * «alltid». Ukedager, klokkeslett og periode er uavhengige av hverandre.
 *
 * En del som ikke er fullstendig og gyldig, faller bort, slik den gjør når
 * tavla leser dokumentet. Valideringen sier fra før lagring; her brukes dette
 * til kortet i admin, som skal vise visningstiden mens den skrives.
 */
export function scheduleFromDraft(schedule) {
    const source = schedule || {};
    return normalizeSchedule({
        days: source.days,
        time: { from: trimmed(source.timeFrom), to: trimmed(source.timeTo) },
        period: { from: trimmed(source.periodFrom), to: trimmed(source.periodTo) },
    });
}

const FROM_DRAFT = {
    looker: (element) => ({ name: trimmed(element.name), url: trimmed(element.url) }),
    statuspage: (element) => ({ components: element.components }),
    status: (element) => ({
        title: trimmed(element.title),
        checks: element.checks.map((check) => ({
            id: check.id,
            name: trimmed(check.name),
            url: trimmed(check.url),
        })),
    }),
    welcome: (element) => ({
        greeting: greetingFrom(element),
        openingHours: element.openingHoursEnabled ? element.days : null,
        showAnimal: element.showAnimal,
        seasons: element.seasons,
    }),
    text: (element) => ({
        title: trimmed(element.title),
        body: trimmed(element.body),
        illustration: element.illustration,
    }),
    weather: (element) => ({
        name: trimmed(element.name),
        lat: coordinate(element.lat),
        lng: coordinate(element.lng),
    }),
    floorplan: (element) => ({ plan: element.plan }),
    departures: (element) => ({
        stopPlaceId: element.stopPlaceId,
        stopPlaceName: trimmed(element.stopPlaceName),
    }),
    advent: (element) => {
        const year = trimmed(element.year);
        return {
            year: year === '' ? null : Number(year),
            // Bare tekst og alternativer: fasiten skrives til `adventKeys`,
            // aldri hit. Tavle-dokumentet er offentlig lesbart.
            doors: element.doors.map((door) => ({
                text: trimmed(door.text),
                options: door.options.map(trimmed),
            })),
        };
    },
};

/**
 * Et tomt felt blir NaN og ikke 0, som `Number('')` gir. Da faller været bort i
 * normaliseringen i stedet for å vise været på 0° nord, 0° øst.
 */
function coordinate(value) {
    const text = trimmed(value);
    return text === '' ? NaN : Number(text);
}

function greetingFrom(element) {
    if (element.greetingMode === 'none') {
        return null;
    }
    return element.greetingMode === 'text' ? trimmed(element.greetingText) : GREETING_AUTO;
}

/**
 * Typene «+ Legg til» skal tilby i feltet, i katalogens rekkefølge.
 *
 * Typer som bare kan stå én gang, er borte når de står et sted på skjermen,
 * også i et annet felt: været bor ett sted, ellers poller tavla api.met.no to
 * ganger. Et fullt felt tilbyr ingenting. Regelen håndheves ikke som en
 * validering. Typen er rett og slett ikke tilgjengelig.
 */
export function availableTypes(draft, field) {
    if (draft.screen[field].length >= FIELD_LIMITS[field]) {
        return [];
    }
    const present = new Set();
    for (const name of FIELDS) {
        draft.screen[name].forEach((element) => present.add(element.type));
    }
    return Object.keys(ELEMENT_TYPES).filter((type) => {
        const spec = ELEMENT_TYPES[type];
        return spec.fields.indexOf(field) !== -1 && (spec.multiple || !present.has(type));
    });
}

/**
 * Legger et nytt element sist i feltet, med tomme felt og uten visningstid.
 *
 * `year` brukes bare for kalenderen, og kommer utenfra fordi denne fila ikke
 * skal kjenne klokka. `id` kan gis for testene; ellers lages en ny. En type
 * feltet ikke tilbyr, gir draften tilbake uendret.
 */
export function addElement(draft, field, type, { year, id } = {}) {
    if (availableTypes(draft, field).indexOf(type) === -1) {
        return draft;
    }
    const element = {
        id: id === undefined ? unusedId(draft) : id,
        type,
        schedule: scheduleDraftFrom(null),
        ...EMPTY[type](year),
    };
    return withField(draft, field, draft.screen[field].concat([element]));
}

/** En tom rad i driftsstatusen. */
export function newCheck() {
    return { id: newElementId(), name: '', url: '' };
}

const EMPTY = {
    looker: () => ({ name: '', url: '' }),
    statuspage: () => ({ components: [] }),
    // Én tom rad, så det er synlig hva som skal fylles inn.
    status: () => ({ title: '', checks: [newCheck()] }),
    welcome: () => ({
        greetingMode: 'auto',
        greetingText: '',
        openingHoursEnabled: false,
        days: normalizeDays([]),
        showAnimal: true,
        seasons: copySeasons(DEFAULT_SEASONS),
    }),
    text: () => ({ title: '', body: '', illustration: null }),
    weather: () => ({ name: '', lat: '', lng: '' }),
    // Repoet har nøyaktig én plantegning, og synken i
    // scripts/sync-floorplan.mjs er hardkodet mot den.
    floorplan: () => ({ plan: FLOORPLAN_PLANS[0] }),
    departures: () => ({ stopPlaceId: '', stopPlaceName: '' }),
    advent: (year) => ({
        year: year === undefined ? '' : String(year),
        doors: normalizeDoors([]).map((door) => ({ ...door, correct: null, savedOptionCount: 0 })),
    }),
};

/** En ny id som ikke er i bruk på tavla. */
function unusedId(draft) {
    const ids = new Set();
    for (const field of FIELDS) {
        draft.screen[field].forEach((element) => ids.add(element.id));
    }
    let id = newElementId();
    while (ids.has(id)) {
        id = newElementId();
    }
    return id;
}

export function removeElement(draft, field, id) {
    return withField(draft, field, draft.screen[field].filter((element) => element.id !== id));
}

/**
 * Bytter plass med naboen til venstre (-1) eller høyre (1). Rekkefølgen i
 * feltet er rekkefølgen på skjermen. Står elementet allerede ytterst, gis
 * draften tilbake uendret.
 */
export function moveElement(draft, field, id, delta) {
    const list = draft.screen[field];
    const from = list.findIndex((element) => element.id === id);
    const to = from + delta;
    if (from === -1 || to < 0 || to >= list.length) {
        return draft;
    }
    const moved = list.slice();
    moved[from] = list[to];
    moved[to] = list[from];
    return withField(draft, field, moved);
}

/**
 * Fletter `changes` inn i elementet, ett nivå ned. En endret visningstid sendes
 * derfor inn hel: `{ schedule: { ...element.schedule, days } }`.
 */
export function updateElement(draft, field, id, changes) {
    return withField(draft, field, draft.screen[field].map((element) => (
        element.id === id ? { ...element, ...changes } : element
    )));
}

function withField(draft, field, list) {
    return { ...draft, screen: { ...draft.screen, [field]: list } };
}

/**
 * Teksten på kortet i admin: det viktigste innholdet i elementet.
 *
 * Velkomstbildet viser årstiden det har nå, etter tavlas egne perioder. `now`
 * kommer utenfra fordi denne fila ikke skal kjenne klokka; admin sender inn
 * `networkNow()`.
 */
export function elementSummary(element, { now = new Date() } = {}) {
    switch (element.type) {
    case 'welcome':
        return `${SCENE_LABELS[sceneAt(now, normalizeSeasons(element.seasons))]} nå`;
    case 'text':
        return trimmed(element.title) === '' ? 'Uten tittel' : `«${trimmed(element.title)}»`;
    case 'weather':
        return trimmed(element.name) || 'Ikke noe sted valgt';
    case 'floorplan':
        return FLOORPLAN_LABELS[element.plan] || element.plan;
    case 'departures':
        return trimmed(element.stopPlaceName) || 'Ingen holdeplass valgt';
    case 'advent':
        return trimmed(element.year) === '' ? 'Julekalender' : `Julekalender ${trimmed(element.year)}`;
    case 'status':
        return element.checks.length === 1 ? '1 tjeneste' : `${element.checks.length} tjenester`;
    case 'looker':
        return trimmed(element.name) || 'Uten navn';
    case 'statuspage':
        if (element.components.length === 0) {
            return 'Ingen tjenester valgt';
        }
        return element.components.length === 1
            ? element.components[0].name
            : `${element.components.length} tjenester`;
    default:
        return '';
    }
}

/**
 * Fasitene som skal skrives til `adventKeys` når skjemaet lagres, og datoene
 * hvis fasit skal slettes fordi luka ikke lenger er en quizluke.
 *
 * Alle de andre lukene slettes, ikke bare de som var quiz før: en sletting av
 * et dokument som ikke finnes er gratis og ufarlig, og da trenger ikke
 * skjemaet å huske hva som lå der.
 *
 * Uten kalender på tavla er det ingenting å skrive eller slette. Fasitene hører
 * til en kalender som kan legges til igjen.
 */
export function adventKeysFrom(draft, { now }) {
    const advent = findElement(draft.screen.middle, 'advent');
    const keys = [];
    const removedDates = [];
    if (!advent) {
        return { keys, removedDates };
    }
    const year = Number(advent.year);
    advent.doors.forEach((door, index) => {
        const number = index + 1;
        const date = adventDate(year, number);
        if (isQuizDoor(door) && door.correct !== null) {
            keys.push({ date, correct: door.correct, ...adventWindow(year, number) });
        } else if (!isDoorLocked(year, number, now)) {
            // En luke som har åpnet, får aldri fasiten slettet herfra: svarene
            // på den er avgitt, og poengene står på spill. Fjernes kalenderen
            // og legges til igjen midt i desember, er alle lukene tomme i
            // skjemaet. Uten denne sperren ville lagringen slettet alt.
            removedDates.push(date);
        }
    });
    return { keys, removedDates };
}

/**
 * Om et alternativ kan endres eller fjernes. Når luka har åpnet, er bare de
 * alternativene som fantes da skjemaet ble lastet, låst.
 */
export function canEditOption(door, index, locked) {
    return !locked || index >= door.savedOptionCount;
}

function trimmed(value) {
    return typeof value === 'string' ? value.trim() : '';
}
