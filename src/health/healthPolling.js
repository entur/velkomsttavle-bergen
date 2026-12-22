/**
 * Polling av helsesjekkene.
 *
 * Samme form som `startDeparturePolling`, og utenfor React av samme grunn:
 * karusellen avmonterer sliden mellom hver visning, og dempingen må huske
 * forrige svar.
 */
import { networkNow } from '../time/networkClock.js';
import { fetchHealth as fetchHealthResult } from './healthCheck.js';
import { CHECKING, nextHealthState } from './healthState.js';

export const HEALTH_REFRESH_MS = 60 * 1000;

/**
 * Henter én gang med en gang, og deretter `intervalMs` etter at en runde er
 * ferdig, så runder aldri hoper seg opp. Returnerer en stopp-funksjon.
 */
export function startHealthPolling({
    urls,
    onData,
    fetchHealth = fetchHealthResult,
    now = networkNow,
    intervalMs = HEALTH_REFRESH_MS,
    setTimer = setTimeout,
    clearTimer = clearTimeout,
}) {
    // To sjekker kan peke på samme adresse. Den spørres bare én gang, ellers
    // ville dempingen talt samme feil to ganger.
    const uniqueUrls = [...new Set(urls)];
    const states = new Map(uniqueUrls.map((url) => [url, CHECKING]));
    let stopped = false;
    let timer = null;

    async function refresh() {
        // `fetchHealth` lover å ikke kaste, men én avvisning her ville stanset
        // pollingen for godt på en skjerm som aldri laster seg på nytt.
        const results = await Promise.all(
            uniqueUrls.map(async (url) => {
                try {
                    return await fetchHealth(url);
                } catch {
                    return { state: 'unreachable', hasStatus: false, components: [] };
                }
            }),
        );
        if (stopped) return;
        try {
            const checkedAt = now();
            uniqueUrls.forEach((url, i) => states.set(url, nextHealthState(states.get(url), results[i], checkedAt)));
            onData(Object.fromEntries(states));
        } catch (error) {
            console.warn('Driftsstatusen ble ikke oppdatert, prøver igjen i neste runde', error);
        } finally {
            // I `finally` av samme grunn som over: et kast her skal ikke stanse
            // pollingen. `stopped` sjekkes på nytt, for `onData` kan ha stoppet den.
            if (!stopped) timer = setTimer(refresh, intervalMs);
        }
    }

    refresh();

    return function stop() {
        stopped = true;
        if (timer !== null) clearTimer(timer);
    };
}
