/**
 * Adressene i driftsstatusen som streng, eller `null` uten aktivt element.
 *
 * `App` bruker den som avhengighet for pollingen, og når den endrer seg,
 * tømmes svarene. Adressene sorteres derfor: flytter noen en tjeneste i admin,
 * er det de samme adressene, og da skal ikke «Nede siden …» begynne på nytt.
 * Rekkefølgen på skjermen kommer fra `checks` og følger ikke denne.
 */
export function healthUrlsKey(statusElement) {
    return statusElement ? JSON.stringify(statusElement.checks.map((check) => check.url).sort()) : null;
}
