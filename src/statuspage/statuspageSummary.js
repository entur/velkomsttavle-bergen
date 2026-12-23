/**
 * Henting og tolking av `summary.json` fra status.entur.org (Atlassian
 * Statuspage). Åpent for nettlesere, uten nøkkel.
 *
 * Svaret er stort. Her beholdes bare det stripa og admin bruker. Har det ikke
 * formen vi venter, er det ikke noe svar: tavla skal aldri lese «ingen
 * driftsmeldinger» ut av noe den ikke forsto.
 */
export const STATUSPAGE_SUMMARY_URL = 'https://status.entur.org/api/v2/summary.json';
export const STATUSPAGE_TIMEOUT_MS = 10000;

/** Meldinger som er over. De skal ikke være i svaret, men skal uansett ikke vises. */
const FINISHED = ['resolved', 'postmortem', 'completed'];

/**
 * `{ components, notices }`, eller `null` hvis svaret ikke er forstått.
 *
 * `components` er de som kan velges, i rekkefølgen svaret har, med navnet på
 * gruppen de hører til. Selve gruppene er ikke med: hendelsene er alltid knyttet
 * til enkeltkomponenter.
 */
export function parseSummary(body) {
    if (!body || typeof body !== 'object'
        || !Array.isArray(body.components)
        || !Array.isArray(body.incidents)
        || !Array.isArray(body.scheduled_maintenances)) {
        return null;
    }
    const groups = new Map();
    for (const component of body.components) {
        if (component && component.group === true) {
            groups.set(component.id, component.name);
        }
    }
    return {
        components: body.components
            .filter((component) => component && component.group !== true && isText(component.id) && isText(component.name))
            .map((component) => ({
                id: component.id,
                name: component.name,
                status: component.status,
                group: groups.get(component.group_id) ?? null,
            })),
        notices: [
            ...body.incidents.map((notice) => noticeFrom(notice, false)),
            ...body.scheduled_maintenances.map((notice) => noticeFrom(notice, true)),
        ].filter(Boolean),
    };
}

function noticeFrom(notice, maintenance) {
    if (!notice || !isText(notice.id) || !isText(notice.name) || FINISHED.includes(notice.status)) {
        return null;
    }
    return {
        id: notice.id,
        title: notice.name.trim(),
        status: notice.status,
        impact: notice.impact,
        maintenance,
        startsAt: dateFrom(notice.scheduled_for),
        endsAt: dateFrom(notice.scheduled_until),
        componentIds: (Array.isArray(notice.components) ? notice.components : [])
            .map((component) => component && component.id)
            .filter(isText),
    };
}

function dateFrom(value) {
    const date = isText(value) ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? date : null;
}

function isText(value) {
    return typeof value === 'string' && value !== '';
}

/** Henter og tolker svaret. Gir `null` ved alle slags feil, og kaster aldri. */
export async function fetchSummary({
    fetchImpl = fetch,
    timeoutMs = STATUSPAGE_TIMEOUT_MS,
    setTimer = setTimeout,
    clearTimer = clearTimeout,
} = {}) {
    const controller = new AbortController();
    let timer;
    // Et eget løp mot klokka, som i `healthCheck.js`: en kropp som aldri kommer,
    // skal ikke stanse pollingen på en skjerm som aldri laster seg på nytt.
    const timeout = new Promise((resolve) => {
        timer = setTimer(() => {
            resolve(null);
            controller.abort();
        }, timeoutMs);
    });
    try {
        return await Promise.race([requestSummary(fetchImpl, controller.signal), timeout]);
    } catch {
        return null;
    } finally {
        clearTimer(timer);
    }
}

async function requestSummary(fetchImpl, signal) {
    const response = await fetchImpl(STATUSPAGE_SUMMARY_URL, { cache: 'no-store', credentials: 'omit', signal });
    return response.ok ? parseSummary(await response.json()) : null;
}
