/**
 * Henting og tolking av én helsesjekk, typisk Spring Boots `/actuator/health`.
 *
 * Kiosken spør tjenesten direkte fra nettleseren. Svaret kan inneholde interne
 * detaljer som databasenavn og filstier, og tavla henger synlig for alle.
 * Derfor beholder vi bare tilstanden og navnene på det som er nede, og kroppen
 * logges aldri.
 */

export const HEALTH_TIMEOUT_MS = 10000;

const DOWN_STATUSES = ['DOWN', 'OUT_OF_SERVICE'];

function stateFor(httpStatus, status) {
    // Sier tjenesten selv at den er nede, tror vi på det uansett HTTP-kode
    if (DOWN_STATUSES.includes(status)) return 'down';
    if (httpStatus === 503) return 'down';
    // Andre feilkoder kan like gjerne skyldes feil adresse eller en proxy i veien
    if (httpStatus < 200 || httpStatus >= 300) return 'unknown';
    // Ikke alle helseadresser svarer med en status. Da er et godt svar nok.
    if (status === null) return 'up';
    return status === 'UP' ? 'up' : 'unknown';
}

function failingComponents(components) {
    if (!components || typeof components !== 'object' || Array.isArray(components)) return [];
    return Object.keys(components).filter((name) => {
        const status = components[name]?.status;
        return typeof status === 'string' && status !== 'UP';
    });
}

export function classifyHealth({ httpStatus, body }) {
    const status = typeof body?.status === 'string' ? body.status : null;
    const state = stateFor(httpStatus, status);
    return {
        state,
        hasStatus: status !== null,
        components: state === 'down' ? failingComponents(body?.components) : [],
    };
}

const unreachable = () => ({ state: 'unreachable', hasStatus: false, components: [] });

async function requestHealth(url, fetchImpl, signal) {
    // Ingen egne headere: de ville utløst en CORS-preflight som mange
    // helseadresser ikke svarer på.
    const response = await fetchImpl(url, { cache: 'no-store', credentials: 'omit', signal });
    const text = await response.text();
    let body = null;
    try {
        body = JSON.parse(text);
    } catch {
        // En HTML-side er også et svar, bare uten status
    }
    return classifyHealth({ httpStatus: response.status, body });
}

/** Henter og tolker ett svar. Kaster aldri. */
export async function fetchHealth(
    url,
    { fetchImpl = fetch, timeoutMs = HEALTH_TIMEOUT_MS, setTimer = setTimeout, clearTimer = clearTimeout } = {},
) {
    const controller = new AbortController();
    let timer;
    // Et eget løp mot klokka, så vi får et resultat også når `fetch` eller
    // `text()` ikke bryr seg om avbruddet. Skjermen laster seg aldri på nytt,
    // og en henting som henger ville blitt hengende.
    const timeout = new Promise((resolve) => {
        timer = setTimer(() => {
            resolve(unreachable());
            controller.abort();
        }, timeoutMs);
    });
    try {
        return await Promise.race([requestHealth(url, fetchImpl, controller.signal), timeout]);
    } catch {
        return unreachable();
    } finally {
        clearTimer(timer);
    }
}
