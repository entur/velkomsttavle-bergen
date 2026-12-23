/**
 * Polling av driftsmeldingene fra status.entur.org. Samme form som
 * `startHealthPolling`, og eies av `App` av samme grunn.
 */
import { fetchSummary as fetchStatuspageSummary } from './statuspageSummary.js';

export const STATUSPAGE_REFRESH_MS = 60 * 1000;

/** Så lenge vises det siste svaret selv om det ikke kommer nye. */
export const STATUSPAGE_STALE_MS = 10 * 60 * 1000;

/**
 * Henter med en gang, og så `intervalMs` etter hver runde. `onData` får
 * `{ summary, contact }` etter hver runde: `summary` er det siste gode svaret,
 * eller `null` før det første. `contact` er `false` når det har gått
 * `STATUSPAGE_STALE_MS` siden forrige svar, eller siden start.
 *
 * `elapsed` er tid siden siden ble åpnet, ikke klokka. Klokka på skjermen
 * stilles etter nettet og kan hoppe flere minutter.
 */
export function startStatuspagePolling({
    onData,
    fetchSummary = fetchStatuspageSummary,
    elapsed = () => performance.now(),
    intervalMs = STATUSPAGE_REFRESH_MS,
    setTimer = setTimeout,
    clearTimer = clearTimeout,
}) {
    let stopped = false;
    let timer = null;
    let summary = null;
    let answeredAt = elapsed();

    async function refresh() {
        let next = null;
        try {
            next = await fetchSummary();
        } catch {
            // `fetchSummary` lover å ikke kaste, men ett kast ville stanset
            // pollingen for godt.
        }
        if (stopped) return;
        if (next) {
            summary = next;
            answeredAt = elapsed();
        }
        try {
            onData({ summary, contact: elapsed() - answeredAt < STATUSPAGE_STALE_MS });
        } catch (error) {
            console.warn('Driftsmeldingene ble ikke oppdatert, prøver igjen i neste runde', error);
        } finally {
            if (!stopped) timer = setTimer(refresh, intervalMs);
        }
    }

    refresh();

    return function stop() {
        stopped = true;
        if (timer !== null) clearTimer(timer);
    };
}
