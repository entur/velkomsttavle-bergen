/**
 * Høyden på toppfeltet når det er et midtfelt under og toppen viser noe annet
 * enn ett velkomstbilde alene. Da er høyden fast og ikke styrt av innholdet, så
 * feltet ikke endrer høyde når sliden bytter.
 *
 * Med ett varsel er 42vh nok: målt på høykant 1080×1920 får fem tjenester nede,
 * en full tekstside og velkomstbildet kompakt plass. Hvert varsel til tar
 * rundt 6vh (to linjer), og med tre ble rader i driftsstatusen klippet. Feltet
 * vokser derfor like mye, så det er midtfeltet som gir fra seg plassen. Det
 * stopper på tre varsler, ellers ble det for lite igjen til midten.
 *
 * `alertCount` er varslene som vises nå. Høyden avhenger ikke av sliden.
 *
 * Uten JSX, slik at det kan testes med `node --test`.
 */
const BASE = 42;
const PER_EXTRA_ALERT = 6;
const MAX = 54;

export function topFieldHeight(alertCount) {
    const extra = Math.max(0, alertCount - 1) * PER_EXTRA_ALERT;
    return `${Math.min(MAX, BASE + extra)}vh`;
}
