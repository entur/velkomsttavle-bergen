/**
 * Oversettelsen mellom tavlas config og den flate formen skjemafeltene jobber
 * med, og operasjonene skjemaet gjør på draften.
 *
 * Uten JSX og uten Firebase-import, slik at den kan testes med `node --test`.
 * Logikken lå tidligere i BoardConfigForm.jsx og var derfor utestet — `node
 * --test` globber ikke `.jsx`.
 */
import {
    CAROUSEL_TYPES,
    FLOORPLAN_PLANS,
    GREETING_AUTO,
    findElement,
    legacyFieldsFrom,
    normalizeBoardConfig,
} from './boardConfig.js';
import { adventDate, adventWindow, isDoorLocked, isQuizDoor, normalizeDoors } from './advent.js';
import { normalizeDays } from './openingHours.js';

/**
 * Config → den flate formen skjemafeltene jobber med.
 *
 * `year` er inneværende år, og brukes bare når kalenderen ikke har lagret noe
 * år (tavler fra før quizen). Uten den ville «År» stå tomt og stoppe all
 * lagring — også av en hilsen som ikke har noe med kalenderen å gjøre.
 */
export function draftFrom(board, { year } = {}) {
    // Overgang til Task 8: skjemaet jobber fortsatt på de gamle feltene, og får
    // dem avledet fra skjermen. Tekstsider og visningstider vises ikke her.
    const legacy = legacyFieldsFrom(board.screen);
    const greeting = findElement(legacy.middle, 'greeting');
    const openingHours = findElement(legacy.middle, 'openingHours');
    const weather = findElement(legacy.carousel, 'weather');
    const bottomWeather = findElement(legacy.bottom, 'weather');
    const weatherModule = bottomWeather ?? weather;
    const floorplan = findElement(legacy.carousel, 'floorplan');
    const departures = findElement(legacy.carousel, 'departures');
    const advent = findElement(legacy.carousel, 'advent');
    return {
        id: board.id,
        name: board.name,
        placeName: board.placeName,
        topKind: board.top.kind,
        topSurface: board.topSurface,
        middleSurface: board.middleSurface,
        staffImage: legacy.staffImage,
        greetingEnabled: Boolean(greeting),
        greetingAuto: !greeting || greeting.text === GREETING_AUTO,
        greetingText: greeting && greeting.text !== GREETING_AUTO ? greeting.text : '',
        openingHoursEnabled: Boolean(openingHours),
        days: normalizeDays(openingHours ? openingHours.days : []),
        // Været bor ett sted. Ett felt med tre verdier gjør regelen strukturell:
        // kortene i karusellen og valget i bunnstripa utledes begge av den, så
        // været kan ikke stå to steder samtidig.
        weatherPlacement: bottomWeather ? 'stripe' : (weather ? 'karusell' : 'av'),
        weatherName: weatherModule ? weatherModule.name : '',
        // Koordinatene er strenger i skjemaet: et halvskrevet «60.» er ikke et
        // tall, og feltet skal ikke hoppe mens man skriver.
        weatherLat: weatherModule ? String(weatherModule.lat) : '',
        weatherLng: weatherModule ? String(weatherModule.lng) : '',
        floorplanEnabled: Boolean(floorplan),
        floorplanPlan: floorplan ? floorplan.plan : FLOORPLAN_PLANS[0],
        departuresEnabled: Boolean(departures),
        stopPlaceId: departures ? departures.stopPlaceId : '',
        stopPlaceName: departures ? departures.stopPlaceName : '',
        adventEnabled: Boolean(advent),
        // `correct` er fasiten. Den ligger aldri i tavle-dokumentet, så her er
        // den alltid null; skjemaet fyller den inn fra `adventKeys` etterpå.
        //
        // `savedOptionCount` er hvor mange alternativer luka hadde da skjemaet
        // ble lastet. Bare de er låst når luka har åpnet: nye alternativer
        // bakerst endrer ikke hva lagrede svar betyr.
        adventDoors: normalizeDoors(advent ? advent.doors : []).map((door) => ({
            ...door,
            correct: null,
            savedOptionCount: door.options.length,
        })),
        adventYear: adventYearFrom(advent, year),
        carouselSurface: board.carouselSurface,
        bottomSurface: board.bottomSurface,
    };
}

/**
 * Den flate formen → config, slik repositoryet vil ha den.
 *
 * Overgang til Task 8: skjemaet bygger de gamle feltene, og normaliseringen
 * gjør dem om til `screen`. Det betyr at en lagring her erstatter skjermen med
 * det skjemaet kjenner: velkomstbildet, de gamle modulene i katalogens
 * rekkefølge, standard årstider og ingen visningstider.
 */
export function configFrom(draft) {
    const middle = [];
    if (draft.greetingEnabled) {
        middle.push({
            type: 'greeting',
            text: draft.greetingAuto ? GREETING_AUTO : draft.greetingText.trim(),
        });
    }
    if (draft.openingHoursEnabled) {
        middle.push({ type: 'openingHours', days: draft.days });
    }

    // Bygges uansett plassering, også når `weatherPlacement` er 'av' — den
    // brukes bare bak de to plasseringssjekkene under, og forkastes stille
    // (Number('') === 0 slipper aldri ut, den skrives aldri til noen liste).
    const weatherModule = {
        type: 'weather',
        name: draft.weatherName.trim(),
        lat: Number(draft.weatherLat),
        lng: Number(draft.weatherLng),
    };

    const carousel = [];
    if (draft.weatherPlacement === 'karusell') {
        carousel.push(weatherModule);
    }
    if (draft.floorplanEnabled) {
        carousel.push({ type: 'floorplan', plan: draft.floorplanPlan });
    }
    if (draft.departuresEnabled) {
        carousel.push({
            type: 'departures',
            stopPlaceId: draft.stopPlaceId,
            stopPlaceName: draft.stopPlaceName.trim(),
        });
    }
    if (draft.adventEnabled) {
        carousel.push({
            type: 'advent',
            year: Number(draft.adventYear),
            // Bare tekst og alternativer: fasiten skrives til `adventKeys`,
            // aldri hit — tavle-dokumentet er offentlig lesbart.
            doors: draft.adventDoors.map((door) => ({
                text: door.text.trim(),
                options: door.options.map((option) => option.trim()),
            })),
        });
    }

    const bottom = draft.weatherPlacement === 'stripe' ? [weatherModule] : [];

    return normalizeBoardConfig(draft.id, {
        name: draft.name.trim(),
        placeName: draft.placeName.trim(),
        topSurface: draft.topSurface,
        middleSurface: draft.middleSurface,
        staffImage: draft.staffImage,
        top: { kind: draft.topKind },
        carouselSurface: draft.carouselSurface,
        bottomSurface: draft.bottomSurface,
        middle,
        carousel,
        bottom,
    });
}

/**
 * Kortene karusellen viser i skjemaet, i katalogens rekkefølge.
 *
 * Rekkefølgen er katalogens og ikke draftens fordi det er rekkefølgen på
 * skjermen: `normalizeModules` i boardConfig itererer katalogen, ikke
 * dokumentet. Skjemaet skal vise den samme rekkefølgen tavla bruker.
 */
export function carouselCards(draft) {
    return CAROUSEL_TYPES.filter((type) => hasCarouselModule(draft, type));
}

/**
 * Typene «Legg til»-raden skal tilby.
 *
 * Været faller bort når det står i bunnstripa: været bor ett sted, ellers
 * poller tavla api.met.no to ganger. Regelen håndheves ikke som en validering
 * — modulen er rett og slett ikke tilgjengelig.
 */
export function availableCarouselTypes(draft) {
    return CAROUSEL_TYPES.filter((type) => (
        !hasCarouselModule(draft, type) && !(type === 'weather' && draft.weatherPlacement === 'stripe')
    ));
}

/**
 * `year` brukes bare for kalenderen, og kommer utenfra fordi denne fila ikke
 * skal kjenne klokka. Et årstall som står fra før, beholdes.
 */
export function addCarouselModule(draft, type, { year } = {}) {
    if (type === 'weather') {
        return { ...draft, weatherPlacement: 'karusell' };
    }
    if (type === 'floorplan') {
        // Repoet har nøyaktig én plantegning, og synken i
        // scripts/sync-floorplan.mjs er hardkodet mot den.
        return { ...draft, floorplanEnabled: true, floorplanPlan: FLOORPLAN_PLANS[0] };
    }
    if (type === 'advent') {
        return {
            ...draft,
            adventEnabled: true,
            adventYear: draft.adventYear || (year === undefined ? '' : String(year)),
        };
    }
    return { ...draft, departuresEnabled: true };
}

/**
 * Fjerner kortet, men beholder feltene det fylte ut. Legger du kortet til
 * igjen, skal stedet og koordinatene stå der fortsatt.
 */
export function removeCarouselModule(draft, type) {
    if (type === 'weather') {
        return { ...draft, weatherPlacement: 'av' };
    }
    if (type === 'floorplan') {
        return { ...draft, floorplanEnabled: false };
    }
    if (type === 'advent') {
        return { ...draft, adventEnabled: false };
    }
    return { ...draft, departuresEnabled: false };
}

/** Modulen bunnstripa viser permanent, eller null for «Ingen». */
export function bottomModule(draft) {
    return draft.weatherPlacement === 'stripe' ? 'weather' : null;
}

export function setBottomModule(draft, type) {
    if (type === 'weather') {
        return { ...draft, weatherPlacement: 'stripe' };
    }
    // «Ingen» skal bare rive ned stripa. Står været i karusellen, har det
    // ingenting med dette valget å gjøre.
    return draft.weatherPlacement === 'stripe' ? { ...draft, weatherPlacement: 'av' } : draft;
}

function hasCarouselModule(draft, type) {
    if (type === 'weather') {
        return draft.weatherPlacement === 'karusell';
    }
    if (type === 'floorplan') {
        return draft.floorplanEnabled;
    }
    if (type === 'advent') {
        return draft.adventEnabled;
    }
    return draft.departuresEnabled;
}

/**
 * Fasitene som skal skrives til `adventKeys` når skjemaet lagres, og datoene
 * hvis fasit skal slettes fordi luka ikke lenger er en quizluke.
 *
 * Alle de andre lukene slettes, ikke bare de som var quiz før: en sletting av
 * et dokument som ikke finnes er gratis og ufarlig, og da trenger ikke
 * skjemaet å huske hva som lå der.
 */
export function adventKeysFrom(draft, { now }) {
    const year = Number(draft.adventYear);
    const keys = [];
    const removedDates = [];
    draft.adventDoors.forEach((door, index) => {
        const number = index + 1;
        const date = adventDate(year, number);
        if (isQuizDoor(door) && door.correct !== null) {
            keys.push({ date, correct: door.correct, ...adventWindow(year, number) });
        } else if (!isDoorLocked(year, number, now)) {
            // En luke som har åpnet, får aldri fasiten slettet herfra: svarene
            // på den er avgitt, og poengene står på spill. Fjernes kalenderen
            // og legges til igjen midt i desember, er alle lukene tomme i
            // skjemaet — uten denne sperren ville lagringen slettet alt.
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

function adventYearFrom(advent, year) {
    if (advent && advent.year !== null) {
        return String(advent.year);
    }
    return advent && year !== undefined ? String(year) : '';
}
