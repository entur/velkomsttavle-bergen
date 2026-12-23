/**
 * Modulkatalogen: hva en tavle kan vise, og hvordan et dokument fra Firestore
 * gjøres om til noe kiosken trygt kan rendre.
 *
 * Uten Firebase-importer og uten JSX, slik at katalogen kan testes med
 * `node --test`.
 *
 * Normaliseringen er kiosken sitt vern. Firestore-reglene kan ikke iterere over
 * en liste og validerer derfor bare grovformen på `screen` og de gamle listene;
 * et dokument skrevet for hånd i konsollet kan altså inneholde tull. Alt som
 * ikke går an å rendre blir derfor kastet her, ikke i komponentene.
 *
 * Skjermen er tre felt (`screen.top`, `screen.middle`, `screen.bottom`) med
 * elementer. Tavler lagret før elementmodellen har bare de gamle feltene
 * (`middle`, `carousel`, `bottom`, `staffImage`), og da bygges `screen` fra dem
 * (`legacyScreen`). Ved lagring skrives begge formene (`toFirestoreBoard`):
 * kiosken laster seg aldri på nytt av seg selv, så skjermer med gammel kode
 * leser de gamle feltene i ukevis.
 */
import { normalizeAdventYear, normalizeDoors } from './advent.js';
import { newElementId } from './elementId.js';
import { normalizeDays } from './openingHours.js';
import { normalizeSchedule } from './schedule.js';
import { normalizeSeasons } from './season.js';
import { isHealthUrl } from '../health/healthUrl.js';
import { isIllustrationId } from '../illustrations/illustrations.js';
import { lookerEmbedUrl } from '../looker/lookerUrl.js';
import { isComponentId } from '../statuspage/statuspageComponentId.js';
import {
    DEFAULT_BOTTOM_SURFACE,
    DEFAULT_CAROUSEL_SURFACE,
    SURFACES,
} from './surfaces.js';

/**
 * Hva som sto i toppen, da det var et valg. Toppen viser nå alltid logoen
 * (`TopLogo.jsx`), og valget er borte fra admin.
 *
 * Feltet `top.kind` normaliseres og lagres likevel som før, fordi
 * firestore.rules krever det (`d.top.kind in ['video', 'logo']`). Ingenting på
 * skjermen leser det. Det samme gjelder `middleSurface`. `topSurface` leses
 * igjen: den er flaten bak alt i toppen (`TopField.jsx`) unntatt velkomstbildet,
 * som fortsatt har sin egen himmel.
 */
export const TOP_KINDS = ['video', 'logo'];

/** Navnene modulene har i admin. Katalogen og etikettene hører sammen. */
export const MODULE_LABELS = {
    greeting: 'Hilsen',
    openingHours: 'Åpningstider',
    weather: 'Været',
    floorplan: 'Plantegning',
    departures: 'Avgangstider',
    advent: 'Julekalender',
    welcome: 'Velkomstbilde',
    text: 'Tekstside',
    status: 'Driftsstatus',
    looker: 'Looker-side',
    statuspage: 'Driftsmeldinger',
};

/** Feltene på skjermen, ovenfra og ned. */
export const FIELDS = ['top', 'middle', 'bottom'];

/**
 * Bunnstripa er én stripe, ikke en karusell. 12 i de andre er et tak som
 * holder dokumentet og admin-raden i en fornuftig størrelse.
 */
export const FIELD_LIMITS = { top: 12, middle: 12, bottom: 1 };

/**
 * Hvor hver elementtype kan stå, og om den kan stå flere ganger.
 *
 * Bare tekstsiden og Looker-siden kan stå flere ganger. Været og avgangene har én polling i
 * `App`, julekalenderen har én fasit per tavle og dato, og det finnes bare én
 * plantegning. Velkomstbildet er ett bilde. Driftsstatusen samler alle
 * tjenestene i ett element, og driftsmeldingene samler komponentene.
 */
export const ELEMENT_TYPES = {
    welcome: { fields: ['top'], multiple: false },
    text: { fields: ['top', 'middle'], multiple: true },
    weather: { fields: ['middle', 'bottom'], multiple: false },
    floorplan: { fields: ['middle'], multiple: false },
    departures: { fields: ['middle'], multiple: false },
    advent: { fields: ['middle'], multiple: false },
    status: { fields: ['top'], multiple: false },
    looker: { fields: ['middle'], multiple: true },
    statuspage: { fields: ['bottom'], multiple: false },
};

export const TEXT_TITLE_MAX_LENGTH = 60;
export const TEXT_BODY_MAX_LENGTH = 280;
export const STATUS_TITLE_MAX_LENGTH = 60;
export const STATUS_NAME_MAX_LENGTH = 40;
export const STATUS_CHECKS_MAX = 10;
export const LOOKER_NAME_MAX_LENGTH = 60;
export const STATUSPAGE_NAME_MAX_LENGTH = 60;
/** Litt over antallet på status.entur.org (34 i desember 2026), så alle kan velges. */
export const STATUSPAGE_COMPONENTS_MAX = 60;

/** Id-ene genereres i admin og er nøkkelen i React og i admin-raden. */
export const ELEMENT_ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const ELEMENT_ID_MAX_LENGTH = 40;

/** Id-en velkomstbildet får når det bygges fra de gamle feltene. */
const LEGACY_WELCOME_ID = 'velkomst';

/**
 * De gamle katalogene. De bestemmer hva de gamle feltene kan inneholde, både når
 * `screen` bygges fra dem og når de skrives for skjermer med gammel kode.
 *
 * `middle` var hilsen og åpningstider. Nå er det velkomstbildet.
 */
export const MIDDLE_TYPES = ['greeting', 'openingHours'];

/**
 * Rekkefølgen her var rekkefølgen på skjermen, og er det fortsatt for en tavle
 * uten `screen`: et gammelt dokument skal gi nøyaktig samme skjerm som før.
 */
export const CAROUSEL_TYPES = ['weather', 'floorplan', 'departures', 'advent'];

/**
 * Bunnstripa rendrer typene eksplisitt i `BottomBand.jsx`, ikke ved å iterere
 * over en registry. En ny type må derfor også legges inn der.
 *
 * Bare vær foreløpig. Plantegningen hører ikke hjemme her: kartet trenger
 * høyde, og etikettene blir ubrukelige på 16vh.
 */
export const BOTTOM_TYPES = ['weather'];

export const FLOORPLAN_PLANS = ['bergen-3'];

/** NSR-id-en til et stoppested. Quay-er og bare tall er ikke stoppesteder. */
export const STOP_PLACE_ID_PATTERN = /^NSR:StopPlace:\d+$/;

export function isValidStopPlaceId(value) {
    return typeof value === 'string' && STOP_PLACE_ID_PATTERN.test(value);
}

export const GREETING_AUTO = 'auto';
export const GREETING_TEXT_MAX_LENGTH = 120;
export const NAME_MAX_LENGTH = 60;
export const PLACE_NAME_MAX_LENGTH = 40;

const DEFAULT_TOP_KIND = 'video';

export function normalizeBoardConfig(id, data = {}) {
    const source = data ?? {};
    return {
        id,
        name: asText(source.name, NAME_MAX_LENGTH),
        placeName: asText(source.placeName, PLACE_NAME_MAX_LENGTH),
        topSurface: bandSurfaceFrom(source, 'topSurface'),
        middleSurface: bandSurfaceFrom(source, 'middleSurface'),
        top: { kind: TOP_KINDS.includes(source.top?.kind) ? source.top.kind : DEFAULT_TOP_KIND },
        carouselSurface: carouselSurfaceFrom(source),
        bottomSurface: SURFACES.includes(source.bottomSurface)
            ? source.bottomSurface
            : DEFAULT_BOTTOM_SURFACE,
        screen: isPlainObject(source.screen) ? normalizeScreen(source.screen) : legacyScreen(source),
    };
}

/**
 * Skjermen bygget fra de gamle feltene, for tavler lagret før elementmodellen.
 *
 * Gir nøyaktig det den gamle koden viste:
 * - `middle` og `staffImage` blir ett velkomstbilde i toppen, med standard
 *   årstider. Velkomstbildet er alltid med, for den gamle koden viste det
 *   alltid, også uten hilsen og åpningstider.
 * - `carousel` blir midten, i katalogens rekkefølge.
 * - `bottom` blir bunnstripa, og vinner været.
 *
 * Id-ene er faste (`velkomst`, ellers typen), så de er de samme ved hver
 * lesing. Det kan bare være én av hver type her, så de kolliderer ikke.
 */
export function legacyScreen(data) {
    const source = data ?? {};
    const middle = normalizeModules(source.middle, MIDDLE_TYPES, MIDDLE_NORMALIZERS);
    const greeting = findElement(middle, 'greeting');
    const openingHours = findElement(middle, 'openingHours');
    const welcome = {
        id: LEGACY_WELCOME_ID,
        type: 'welcome',
        schedule: null,
        greeting: greeting ? greeting.text : null,
        openingHours: openingHours ? openingHours.days : null,
        showAnimal: staffImageFrom(source),
        seasons: normalizeSeasons(undefined),
    };
    const { carousel, bottom } = screenModules(source);
    return {
        top: [welcome],
        middle: carousel.map(legacyElement),
        bottom: bottom.map(legacyElement),
    };
}

function legacyElement(module) {
    return { id: module.type, schedule: null, ...module };
}

/**
 * Går gjennom dokumentlisten i rekkefølge. Rekkefølgen bestemmes i admin, ikke
 * av katalogen lenger.
 *
 * Typer som bare kan stå én gang, følges på tvers av feltene. Bunnen
 * normaliseres først, slik at været der vinner: et dokument redigert for hånd i
 * konsollet skal ikke kunne gi to værmoduler, og dermed to pollinger mot
 * api.met.no.
 */
function normalizeScreen(screen) {
    const taken = new Set();
    const ids = new Set();
    const result = { top: [], middle: [], bottom: [] };
    for (const field of ['bottom', 'top', 'middle']) {
        const list = Array.isArray(screen[field]) ? screen[field] : [];
        list.forEach((raw, index) => {
            if (result[field].length >= FIELD_LIMITS[field] || !isPlainObject(raw)) {
                return;
            }
            const { type } = raw;
            const spec = Object.prototype.hasOwnProperty.call(ELEMENT_TYPES, type) ? ELEMENT_TYPES[type] : null;
            if (!spec || spec.fields.indexOf(field) === -1 || (!spec.multiple && taken.has(type))) {
                return;
            }
            const fields = ELEMENT_NORMALIZERS[type](raw);
            if (!fields) {
                return;
            }
            if (!spec.multiple) {
                taken.add(type);
            }
            const wanted = typeof raw.id === 'string' && ELEMENT_ID_PATTERN.test(raw.id) ? raw.id : `${type}-${index}`;
            result[field].push({
                ...fields,
                id: uniqueId(wanted, ids),
                type,
                schedule: normalizeSchedule(raw.schedule),
            });
        });
    }
    return result;
}

/**
 * Id-en må være unik på tvers av tavla, ellers blander React og admin sammen to
 * elementer. En id som er tatt, får et tall bak og holdes innenfor mønsteret.
 */
function uniqueId(wanted, ids) {
    let id = wanted;
    for (let n = 2; ids.has(id); n += 1) {
        const suffix = `-${n}`;
        id = `${wanted.slice(0, ELEMENT_ID_MAX_LENGTH - suffix.length)}${suffix}`;
    }
    ids.add(id);
    return id;
}

/**
 * De gamle feltene, avledet fra skjermen, for kiosker med gammel kode.
 *
 * Det er det nærmeste den gamle koden kan vise:
 * - `middle` og `staffImage` fra det første velkomstbildet i toppen. Uten
 *   velkomstbilde blir `middle` tom og illustrasjonen av.
 * - `carousel` med den første av hver gammel type i midten. Tekstsider og
 *   visningstider forstår ikke den gamle koden. Det er fire gamle typer, så
 *   listen holder seg innenfor regelen om høyst fem.
 * - `bottom` fra bunnstripa.
 */
export function legacyFieldsFrom(screen) {
    const welcome = findElement(screen.top, 'welcome');
    const middle = [];
    if (welcome && welcome.greeting !== null) {
        middle.push({ type: 'greeting', text: welcome.greeting });
    }
    if (welcome && welcome.openingHours !== null) {
        middle.push({ type: 'openingHours', days: welcome.openingHours });
    }
    return {
        staffImage: welcome ? welcome.showAnimal : false,
        middle,
        carousel: legacyModules(screen.middle, CAROUSEL_TYPES),
        bottom: legacyModules(screen.bottom, BOTTOM_TYPES),
    };
}

function legacyModules(list, types) {
    const seen = new Set();
    const result = [];
    for (const element of list) {
        if (types.indexOf(element.type) === -1 || seen.has(element.type)) {
            continue;
        }
        seen.add(element.type);
        const { id, schedule, ...module } = element;
        result.push(module);
    }
    return result;
}

function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Ansatt-illustrasjonen lå tidligere inne i hilsen-modulen. Dokumenter skrevet
 * før flyttingen har den fortsatt der, og skal se like ut etter oppgraderingen —
 * derfor leses den gamle plasseringen når toppnivået ikke sier noe. Standarden
 * er på: dagens tavler har illustrasjonen.
 */
function staffImageFrom(source) {
    if (typeof source.staffImage === 'boolean') {
        return source.staffImage;
    }
    const list = Array.isArray(source.middle) ? source.middle : [];
    const greeting = list.find((module) => module && module.type === 'greeting');
    return greeting ? greeting.staffImage !== false : true;
}

/**
 * Flaten karusellen står på.
 *
 * Samme mønster som `staffImageFrom`: nytt felt først, gammel plassering som
 * fallback. Dokumenter skrevet før flatetabellen har `carouselTheme` med to
 * verdier, og skal se like ut etter oppgraderingen.
 */
const CAROUSEL_THEME_TO_SURFACE = { dark: 'morkebla', light: 'lys-lavendel' };

function carouselSurfaceFrom(source) {
    if (SURFACES.includes(source.carouselSurface)) {
        return source.carouselSurface;
    }
    return CAROUSEL_THEME_TO_SURFACE[source.carouselTheme] ?? DEFAULT_CAROUSEL_SURFACE;
}

/**
 * Flaten toppen eller midten står på.
 *
 * Samme mønster som `carouselSurfaceFrom`: nytt felt først, gammel plassering
 * som fallback. Dokumenter skrevet før flatetabellen har `theme` med to
 * verdier, og de to verdiene ER to av de seks flatene — samme token, ikke en
 * tilnærming — så en tavle ser identisk ut etter oppgraderingen.
 *
 * De to feltene leses hver for seg, ikke som ett valg: to seksjoner med egen
 * fargevelger er hele poenget med endringen.
 */
const THEME_TO_SURFACE = { dark: 'morkebla', light: 'lavendel' };
const DEFAULT_BAND_SURFACE = 'morkebla';

function bandSurfaceFrom(source, field) {
    if (SURFACES.includes(source[field])) {
        return source[field];
    }
    return THEME_TO_SURFACE[source.theme] ?? DEFAULT_BAND_SURFACE;
}

/**
 * Den gamle karusellen og bunnstripa normaliseres sammen fordi de deler
 * modulkatalog, og fordi regelen «en modul bor ett sted» krever begge listene
 * på én gang.
 *
 * `bottom` vinner. Regelen håndheves her og ikke bare i admin: et dokument
 * redigert for hånd i Firestore-konsollet skal ikke kunne gi to værmoduler, og
 * dermed to pollinger mot api.met.no.
 */
function screenModules(source) {
    const bottom = normalizeModules(source.bottom, BOTTOM_TYPES, MODULE_NORMALIZERS);
    const taken = new Set(bottom.map((module) => module.type));
    const carousel = normalizeModules(source.carousel, CAROUSEL_TYPES, MODULE_NORMALIZERS)
        .filter((module) => !taken.has(module.type));
    return { carousel, bottom };
}

export function findElement(list, type) {
    return list.find((element) => element.type === type);
}

/** Det gamle navnet. Kan fjernes når ingen kall bruker det lenger. */
export const findModule = findElement;

export function boardHeading(placeName) {
    return `Velkommen til Entur ${placeName}`;
}

/**
 * Versjonen av skjermmodellen. Økes når admin får en ny elementtype eller et
 * nytt felt i `screen`: en eldre fane ville kastet det ved neste lagring, og
 * reglene (`olderModel`) avviser derfor lagringen fra den.
 */
export const MODEL_VERSION = 3;

/** Ny verdi til `screen.rev`: modellversjonen og en tilfeldig merkelapp. */
export function newRevision() {
    return `${MODEL_VERSION}-${newElementId()}`;
}

/**
 * `rev` er en ny merkelapp for hver lagring, lagt i `screen`. Reglene
 * (`staleSave`) kjenner igjen en gammel admin-fane på at den endrer de gamle
 * feltene uten å endre `screen`. Uten merkelappen ville ny admin sett lik ut
 * når de gamle feltene har sklidd fra `screen` — redigert i konsollet, eller
 * avledet annerledes av en senere versjon — og lagringen rettet dem opp med
 * uendret `screen`. Da avvises lagringen, og å laste siden på nytt hjelper
 * aldri. Normaliseringen ser bort fra `rev`, så skjermen påvirkes ikke.
 * Parameteren er der for tester som vil sammenligne hele dokumentet.
 *
 * Modellversjonen står foran i `rev`, ikke i et eget `screen.version`. Lagring
 * skjer med merge, som slår sammen nøstede felt: et eget felt ville blitt
 * stående etter en lagring fra en eldre fane, mens `rev` skrives på nytt av
 * alle.
 */
export function toFirestoreBoard(config, userEmail, rev = newRevision()) {
    return {
        name: config.name.trim(),
        placeName: config.placeName.trim(),
        topSurface: config.topSurface,
        middleSurface: config.middleSurface,
        top: { kind: config.top.kind },
        carouselSurface: config.carouselSurface,
        bottomSurface: config.bottomSurface,
        screen: { ...config.screen, rev },
        // Dobbeltskrivingen kan fjernes når alle skjermer er lastet på nytt.
        ...legacyFieldsFrom(config.screen),
        updatedBy: userEmail,
    };
}

const MIDDLE_NORMALIZERS = {
    greeting: (module) => {
        const text = typeof module.text === 'string' ? module.text.trim() : '';
        return {
            type: 'greeting',
            text: text === '' || text === GREETING_AUTO
                ? GREETING_AUTO
                : text.slice(0, GREETING_TEXT_MAX_LENGTH),
        };
    },
    openingHours: (module) => ({ type: 'openingHours', days: normalizeDays(module.days) }),
};

/** Delt av den gamle karusellen, bunnstripa og elementene. Middle har sin egen tabell. */
const MODULE_NORMALIZERS = {
    // Vær uten koordinater kan ikke hente noe. Da er det bedre å la modulen
    // falle bort enn å vise et tomt felt — en slide karusellen står 30
    // sekunder på, eller en stripe som aldri får noe å vise.
    weather: (module) => {
        const lat = Number(module.lat);
        const lng = Number(module.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return null;
        }
        return { type: 'weather', name: asText(module.name, PLACE_NAME_MAX_LENGTH), lat, lng };
    },
    floorplan: (module) => (
        FLOORPLAN_PLANS.includes(module.plan) ? { type: 'floorplan', plan: module.plan } : null
    ),
    // Uten et brukbart stoppested kan modulen ikke slå opp noe. Da er det bedre
    // å la den falle bort enn å vise en tom slide karusellen står 30 sekunder på.
    // (Avganger finnes bare i CAROUSEL_TYPES, ikke BOTTOM_TYPES — «slide» er
    // derfor riktig her, i motsetning til i vær-normalisatoren over.)
    departures: (module) => (
        isValidStopPlaceId(module.stopPlaceId)
            ? {
                type: 'departures',
                stopPlaceId: module.stopPlaceId,
                stopPlaceName: asText(module.stopPlaceName, PLACE_NAME_MAX_LENGTH),
            }
            : null
    ),
    // Tomme luker er lovlige: kalenderen kan stå med bare tall og pynt, og
    // tekstene kan fylles inn underveis i desember.
    advent: (module) => ({
        type: 'advent',
        year: normalizeAdventYear(module.year),
        doors: normalizeDoors(module.doors),
    }),
};

/**
 * Sjekkene i en driftsstatus. Uten navn er det ingenting å vise, og uten en
 * gyldig adresse ingenting å spørre, så begge deler faller bort. Id-ene skal
 * bare være unike innenfor elementet.
 */
function statusChecks(value) {
    const ids = new Set();
    const result = [];
    (Array.isArray(value) ? value : []).forEach((raw, index) => {
        if (result.length >= STATUS_CHECKS_MAX || !isPlainObject(raw)) {
            return;
        }
        const name = asText(raw.name, STATUS_NAME_MAX_LENGTH);
        // Adressen kappes ikke som tekstene: en avkortet adresse peker et annet sted.
        const url = typeof raw.url === 'string' ? raw.url.trim() : '';
        if (name === '' || !isHealthUrl(url)) {
            return;
        }
        const wanted = typeof raw.id === 'string' && ELEMENT_ID_PATTERN.test(raw.id) ? raw.id : `check-${index}`;
        result.push({ id: uniqueId(wanted, ids), name, url });
    });
    return result;
}

/**
 * Komponentene fra status.entur.org som stripa skal følge. Navnet lagres sammen
 * med id-en, så tavla og admin har noe å vise også uten svar derfra.
 */
function statuspageComponents(value) {
    const seen = new Set();
    const result = [];
    for (const raw of Array.isArray(value) ? value : []) {
        if (result.length >= STATUSPAGE_COMPONENTS_MAX || !isPlainObject(raw)) {
            continue;
        }
        const name = asText(raw.name, STATUSPAGE_NAME_MAX_LENGTH);
        if (name === '' || !isComponentId(raw.id) || seen.has(raw.id)) {
            continue;
        }
        seen.add(raw.id);
        result.push({ id: raw.id, name });
    }
    return result;
}

/**
 * Typefeltene til elementene. Gir null når elementet ikke kan rendres, og da
 * faller det bort. Id, type og visningstid legges på i `normalizeScreen`.
 */
const ELEMENT_NORMALIZERS = {
    // Navnet vises bare i admin, så en side uten navn vises likevel.
    looker: (element) => {
        const url = lookerEmbedUrl(element.url);
        return url === null ? null : { name: asText(element.name, LOOKER_NAME_MAX_LENGTH), url };
    },
    statuspage: (element) => {
        const components = statuspageComponents(element.components);
        return components.length === 0 ? null : { components };
    },
    // En status uten sjekker har ingenting å si, så den faller bort. Tittelen
    // er valgfri.
    status: (element) => {
        const checks = statusChecks(element.checks);
        if (checks.length === 0) {
            return null;
        }
        return { title: asText(element.title, STATUS_TITLE_MAX_LENGTH), checks };
    },
    welcome: (element) => ({
        greeting: welcomeGreeting(element.greeting),
        openingHours: Array.isArray(element.openingHours) ? normalizeDays(element.openingHours) : null,
        showAnimal: typeof element.showAnimal === 'boolean' ? element.showAnimal : true,
        seasons: normalizeSeasons(element.seasons),
    }),
    // Tittelen er påkrevd. En tekstside uten tittel er en tom flate karusellen
    // står på, så den faller bort. En illustrasjon som ikke finnes i katalogen
    // (for eksempel fordi den er fjernet fra Linje), blir ingen, ikke et
    // ødelagt bilde.
    text: (element) => {
        const title = asText(element.title, TEXT_TITLE_MAX_LENGTH);
        if (title === '') {
            return null;
        }
        return {
            title,
            body: asText(element.body, TEXT_BODY_MAX_LENGTH),
            illustration: isIllustrationId(element.illustration) ? element.illustration : null,
        };
    },
    weather: moduleFields('weather'),
    floorplan: moduleFields('floorplan'),
    departures: moduleFields('departures'),
    advent: moduleFields('advent'),
};

/**
 * Hilsenen: `null` er ingen hilsen. En tom tekst er automatisk, som i den gamle
 * hilsen-modulen. Alt som ikke er tekst eller null, regnes som ingen hilsen.
 */
function welcomeGreeting(value) {
    if (typeof value !== 'string') {
        return null;
    }
    return MIDDLE_NORMALIZERS.greeting({ text: value }).text;
}

/** De gamle modulene har allerede en normaliserer. Elementet bruker den samme. */
function moduleFields(type) {
    return (element) => {
        const module = MODULE_NORMALIZERS[type](element);
        if (!module) {
            return null;
        }
        const { type: _type, ...fields } = module;
        return fields;
    };
}

/**
 * Går gjennom katalogen, ikke gjennom dokumentet. Brukes bare for de gamle
 * feltene. Det gir tre ting på én gang:
 * ukjente typer faller bort, rekkefølgen blir katalogens, og en type som står
 * to ganger blir til én.
 */
function normalizeModules(value, order, normalizers) {
    const list = Array.isArray(value) ? value : [];
    const result = [];
    for (const type of order) {
        const found = list.find((module) => module && module.type === type);
        if (!found) {
            continue;
        }
        const normalized = normalizers[type](found);
        if (normalized) {
            result.push(normalized);
        }
    }
    return result;
}

function asText(value, maxLength) {
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}
