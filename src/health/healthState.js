/**
 * Demping av helsesjekkene.
 *
 * Ett tapt svar skal ikke slå ut på en skjerm alle ser på: en utrulling eller
 * et blaff i nettet er over før neste runde. Derfor vises en feil først den
 * andre gangen på rad, mens ett godt svar er nok til å vise «Oppe» igjen.
 */

/** Frosset, siden alle sjekker starter fra det samme objektet. */
export const CHECKING = Object.freeze({
    state: 'checking',
    since: null,
    checkedAt: null,
    components: Object.freeze([]),
    run: null,
});

const FAILURES_BEFORE_SHOWN = 2;

export function nextHealthState(previous, result, now) {
    if (result.state === 'up') {
        return { state: 'up', since: null, checkedAt: now, components: [], run: null };
    }
    // Alle slags feil teller sammen, ellers kunne en tjeneste som veksler
    // mellom «nede» og «får ikke svar» stått som «Oppe» for alltid. En
    // overbelastet tjeneste gjør nettopp det, så også `since` gjelder hele
    // feilperioden: den sier hvor lenge tjenesten ikke har vært oppe.
    const run = {
        since: previous.run?.since ?? now,
        count: (previous.run?.count ?? 0) + 1,
    };
    if (run.count < FAILURES_BEFORE_SHOWN) {
        return { ...previous, checkedAt: now, run };
    }
    return { state: result.state, since: run.since, checkedAt: now, components: [...result.components], run };
}
