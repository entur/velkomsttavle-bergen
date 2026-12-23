/**
 * Validerer oppsettskjemaet før lagring.
 *
 * Speiler firestore.rules og normaliseringen i boardConfig med vilje: her ligger
 * den gode feilmeldingen, der ligger håndhevingen. Endrer du grensene her, endre
 * dem der også.
 *
 * Returnerer et objekt med feilmelding per nøkkel. Tomt objekt = gyldig.
 * Tavlas egne felt har nøkler som før (`name`, `placeName` og flatene). Feil i
 * et element har nøkkelen `${elementId}.${felt}`, så admin kan vise feilen på
 * riktig kort (`errorsFor`).
 */
import {
    FIELDS,
    FLOORPLAN_PLANS,
    GREETING_TEXT_MAX_LENGTH,
    LOOKER_NAME_MAX_LENGTH,
    NAME_MAX_LENGTH,
    PLACE_NAME_MAX_LENGTH,
    STATUS_NAME_MAX_LENGTH,
    STATUS_TITLE_MAX_LENGTH,
    TEXT_BODY_MAX_LENGTH,
    TEXT_TITLE_MAX_LENGTH,
    isValidStopPlaceId,
} from './boardConfig.js';
import { SURFACES } from './surfaces.js';
import { isLookerShareLink, lookerEmbedUrl } from '../looker/lookerUrl.js';
import { HEALTH_URL_MAX_LENGTH, isHealthUrl } from '../health/healthUrl.js';
import {
    ADVENT_MIN_OPTIONS,
    ADVENT_OPTION_MAX_LENGTH,
    ADVENT_TEXT_MAX_LENGTH,
    normalizeAdventYear,
} from './advent.js';
import { DAY_LABELS, isTimeOfDay } from './openingHours.js';
import { isMonthDay } from './schedule.js';
import { SCENES, SCENE_LABELS } from './season.js';

/**
 * Flatefeltene og meldingen hvert av dem får. Fire felt med samme sjekk, så
 * sjekken skrives én gang.
 *
 * Feilene er i praksis uoppnåelige gjennom skjemaet, siden fargevelgeren bare
 * tilbyr gyldige verdier. De står her som speiling av firestore.rules, slik
 * resten av denne fila gjør.
 */
const SURFACE_FIELDS = [
    ['topSurface', 'Velg en farge for toppen'],
    ['middleSurface', 'Velg en farge for velkomstmeldingen'],
    ['carouselSurface', 'Velg en farge for karusellen'],
    ['bottomSurface', 'Velg en farge for bunnstripa'],
];

const BOTH_OR_NEITHER = 'Fyll inn både fra og til, eller ingen av dem';
const DATE_FORMAT = 'Skriv datoen som DD.MM, for eksempel 01.12';

export function validateBoardInput(draft) {
    const errors = {};

    const name = trimmed(draft.name);
    if (name.length === 0) {
        errors.name = 'Navn er påkrevd';
    } else if (name.length > NAME_MAX_LENGTH) {
        errors.name = `Navn kan være maks ${NAME_MAX_LENGTH} tegn`;
    }

    const placeName = trimmed(draft.placeName);
    if (placeName.length === 0) {
        errors.placeName = 'Stedsnavn er påkrevd';
    } else if (placeName.length > PLACE_NAME_MAX_LENGTH) {
        errors.placeName = `Stedsnavn kan være maks ${PLACE_NAME_MAX_LENGTH} tegn`;
    }

    for (const field of FIELDS) {
        for (const element of draft.screen[field]) {
            const elementErrors = elementErrorsOf(element);
            for (const key of Object.keys(elementErrors)) {
                errors[`${element.id}.${key}`] = elementErrors[key];
            }
        }
    }

    for (const [field, message] of SURFACE_FIELDS) {
        if (!SURFACES.includes(draft[field])) {
            errors[field] = message;
        }
    }

    return errors;
}

/** Feilene til ett element, med nøklene uten prefikset. */
export function errorsFor(errors, elementId) {
    const prefix = `${elementId}.`;
    const result = {};
    for (const key of Object.keys(errors)) {
        if (key.indexOf(prefix) === 0) {
            result[key.slice(prefix.length)] = errors[key];
        }
    }
    return result;
}

export function hasErrors(errors) {
    return Object.keys(errors).length > 0;
}

function elementErrorsOf(element) {
    const errors = {};
    const scheduleError = firstScheduleError(element.schedule);
    if (scheduleError) {
        errors.schedule = scheduleError;
    }
    const check = TYPE_CHECKS[element.type];
    if (check) {
        check(element, errors);
    }
    return errors;
}

const TYPE_CHECKS = {
    looker: (element, errors) => {
        const name = trimmed(element.name);
        if (name.length === 0) {
            errors.name = 'Navn er påkrevd';
        } else if (name.length > LOOKER_NAME_MAX_LENGTH) {
            errors.name = `Navn kan være maks ${LOOKER_NAME_MAX_LENGTH} tegn`;
        }
        if (isLookerShareLink(element.url)) {
            errors.url = 'Delingslenken kan ikke bygges inn. Åpne den, og kopier adressen fra adressefeltet';
        } else if (lookerEmbedUrl(element.url) === null) {
            errors.url = 'Lim inn adressen til en Looker-side, fra adressefeltet i nettleseren';
        }
    },
    statuspage: (element, errors) => {
        if (element.components.length === 0) {
            errors.components = 'Velg minst én tjeneste';
        }
    },
    // Normaliseringen dropper en rad uten navn eller gyldig adresse, så hver
    // rad må sies fra om her. Ellers forsvinner den i stillhet ved lagring.
    status: (element, errors) => {
        if (trimmed(element.title).length > STATUS_TITLE_MAX_LENGTH) {
            errors.title = `Tittel kan være maks ${STATUS_TITLE_MAX_LENGTH} tegn`;
        }
        if (element.checks.length === 0) {
            errors.checks = 'Legg til minst én tjeneste';
        }
        for (const check of element.checks) {
            const name = trimmed(check.name);
            if (name.length === 0) {
                errors[`check-${check.id}-name`] = 'Navn er påkrevd';
            } else if (name.length > STATUS_NAME_MAX_LENGTH) {
                errors[`check-${check.id}-name`] = `Navn kan være maks ${STATUS_NAME_MAX_LENGTH} tegn`;
            }
            const urlError = healthUrlError(trimmed(check.url));
            if (urlError) {
                errors[`check-${check.id}-url`] = urlError;
            }
        }
    },
    welcome: (element, errors) => {
        if (element.greetingMode === 'text') {
            const text = trimmed(element.greetingText);
            if (text.length === 0) {
                errors.greetingText = 'Skriv en tekst, eller velg automatisk hilsen';
            } else if (text.length > GREETING_TEXT_MAX_LENGTH) {
                errors.greetingText = `Hilsen kan være maks ${GREETING_TEXT_MAX_LENGTH} tegn`;
            }
        }
        if (element.openingHoursEnabled) {
            const openingHoursError = firstOpeningHoursError(element.days);
            if (openingHoursError) {
                errors.openingHours = openingHoursError;
            }
        }
        const seasonsError = firstSeasonError(element.seasons);
        if (seasonsError) {
            errors.seasons = seasonsError;
        }
    },
    text: (element, errors) => {
        const title = trimmed(element.title);
        if (title.length === 0) {
            errors.title = 'Tittel er påkrevd';
        } else if (title.length > TEXT_TITLE_MAX_LENGTH) {
            errors.title = `Tittel kan være maks ${TEXT_TITLE_MAX_LENGTH} tegn`;
        }
        if (trimmed(element.body).length > TEXT_BODY_MAX_LENGTH) {
            errors.body = `Teksten kan være maks ${TEXT_BODY_MAX_LENGTH} tegn`;
        }
    },
    // Samme krav uansett hvilket felt været står i: det er de samme
    // koordinatene som sendes til api.met.no.
    weather: (element, errors) => {
        if (trimmed(element.name).length === 0) {
            errors.weatherName = 'Stedsnavn for været er påkrevd';
        }
        if (!isCoordinate(element.lat, 90)) {
            errors.weatherLat = 'Breddegrad må være et tall mellom -90 og 90';
        }
        if (!isCoordinate(element.lng, 180)) {
            errors.weatherLng = 'Lengdegrad må være et tall mellom -180 og 180';
        }
    },
    floorplan: (element, errors) => {
        if (!FLOORPLAN_PLANS.includes(element.plan)) {
            errors.floorplan = 'Velg en plantegning';
        }
    },
    departures: (element, errors) => {
        if (!isValidStopPlaceId(element.stopPlaceId)) {
            errors.stopPlace = 'Søk opp og velg et stoppested';
        }
    },
    advent: (element, errors) => {
        const doorError = firstAdventDoorError(element.doors);
        if (doorError) {
            errors.advent = doorError;
        }
        if (!/^[0-9]{4}$/.test(trimmed(element.year)) || normalizeAdventYear(Number(element.year)) === null) {
            errors.adventYear = 'Skriv et årstall, for eksempel 2026';
        }
    },
};

/**
 * `isHealthUrl` avgjør alene hva som er gyldig. Her velges bare meldingen:
 * «starter med https://» hjelper ingen når adressen allerede gjør det.
 */
function healthUrlError(url) {
    if (isHealthUrl(url)) {
        return null;
    }
    if (/^https:\/\//i.test(url)) {
        if (url.length > HEALTH_URL_MAX_LENGTH) {
            return `Adressen kan være maks ${HEALTH_URL_MAX_LENGTH} tegn`;
        }
        if (hasCredentials(url)) {
            return 'Adressen kan ikke ha brukernavn eller passord i seg';
        }
    }
    return 'Skriv en adresse som starter med https://';
}

function hasCredentials(value) {
    try {
        const url = new URL(value);
        return url.username !== '' || url.password !== '';
    } catch {
        return false;
    }
}

/**
 * Første feil i visningstiden. Skjemaet har én feilrad for den.
 *
 * Ukedager, klokkeslett og periode er uavhengige: hver del kan stå tom, men en
 * del som er påbegynt, må være hel. Klokkeslett over midnatt er ikke lov, så
 * til må være etter fra. Perioden kan gå over nyttår, så der er alle
 * rekkefølger lov.
 */
function firstScheduleError(schedule) {
    const source = schedule || {};
    const timeFrom = trimmed(source.timeFrom);
    const timeTo = trimmed(source.timeTo);
    if (timeFrom !== '' || timeTo !== '') {
        if (timeFrom === '' || timeTo === '') {
            return BOTH_OR_NEITHER;
        }
        if (!isTimeOfDay(timeFrom) || !isTimeOfDay(timeTo)) {
            return 'Skriv klokkeslett som TT:MM, for eksempel 12:00';
        }
        // Tekstsammenlikning er riktig for HH:MM med ledende null.
        if (timeFrom >= timeTo) {
            return 'Til må være etter fra';
        }
    }
    const periodFrom = trimmed(source.periodFrom);
    const periodTo = trimmed(source.periodTo);
    if (periodFrom !== '' || periodTo !== '') {
        if (periodFrom === '' || periodTo === '') {
            return BOTH_OR_NEITHER;
        }
        if (!isMonthDay(periodFrom) || !isMonthDay(periodTo)) {
            return DATE_FORMAT;
        }
    }
    return null;
}

/**
 * Første årstid med en dato som ikke finnes. Normaliseringen ville gitt den
 * standardverdien i stillhet, og da ville tavla vist noe annet enn det som
 * står i skjemaet.
 */
function firstSeasonError(seasons) {
    const source = seasons || {};
    for (const scene of SCENES) {
        const season = source[scene] || {};
        if (!isMonthDay(season.from) || !isMonthDay(season.to)) {
            return `${SCENE_LABELS[scene]}: skriv datoen som DD.MM, for eksempel 01.12`;
        }
    }
    return null;
}

/**
 * Første feil i lukene, ikke 24. Samme grunn som åpningstidene: skjemaet har
 * én feilrad for kalenderen.
 *
 * En luke uten alternativer er en tekstluke og helt i orden. Med alternativer
 * må den være en fullstendig quiz. Ellers ville lagringen enten slettet
 * fasiten (luka blir tekst på skjermen) eller lagret et spørsmål ingen kan
 * svare riktig på.
 */
function firstAdventDoorError(doors) {
    const list = Array.isArray(doors) ? doors : [];
    for (let index = 0; index < list.length; index += 1) {
        const door = list[index];
        const label = `Luke ${index + 1}`;
        if (trimmed(door.text).length > ADVENT_TEXT_MAX_LENGTH) {
            return `${label}: teksten kan være maks ${ADVENT_TEXT_MAX_LENGTH} tegn`;
        }
        const options = Array.isArray(door.options) ? door.options : [];
        if (options.length === 0) {
            continue;
        }
        if (options.length < ADVENT_MIN_OPTIONS) {
            return `${label}: legg inn minst ${ADVENT_MIN_OPTIONS} alternativer, eller fjern alle`;
        }
        const empty = options.findIndex((option) => trimmed(option) === '');
        if (empty !== -1) {
            return `${label}: alternativ ${empty + 1} er tomt`;
        }
        const tooLong = options.findIndex((option) => trimmed(option).length > ADVENT_OPTION_MAX_LENGTH);
        if (tooLong !== -1) {
            return `${label}: alternativ ${tooLong + 1} kan være maks ${ADVENT_OPTION_MAX_LENGTH} tegn`;
        }
        if (!Number.isInteger(door.correct) || door.correct < 0 || door.correct >= options.length) {
            return `${label}: velg riktig svar`;
        }
    }
    return null;
}

/**
 * Én melding om gangen, ikke sju. Skjemaet har én feilrad for åpningstidene, og
 * en liste med sju halvferdige feil hjelper ingen.
 */
function firstOpeningHoursError(days) {
    const list = Array.isArray(days) ? days : [];
    for (const day of list) {
        if (day.closed) {
            continue;
        }
        if (!isTimeOfDay(day.opens) || !isTimeOfDay(day.closes)) {
            return `${DAY_LABELS[day.day]}: klokkeslettene må være på formen 08:00`;
        }
        if (day.opens >= day.closes) {
            return `${DAY_LABELS[day.day]}: stengetid må være etter åpningstid`;
        }
    }
    if (list.every((day) => day.closed)) {
        return 'Minst én dag må ha en åpningstid';
    }
    return null;
}

function isCoordinate(value, limit) {
    const text = trimmed(value);
    const number = Number(text);
    return text !== '' && Number.isFinite(number) && Math.abs(number) <= limit;
}

function trimmed(value) {
    return typeof value === 'string' ? value.trim() : '';
}
