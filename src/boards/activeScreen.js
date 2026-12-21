/**
 * Elementene på skjermen som skal vises akkurat nå.
 *
 * Uten Firebase-importer og uten JSX, slik at det kan testes med `node --test`.
 *
 * Filtreringen gir tilbake de samme element-objektene, ikke kopier. Da holder
 * React-nøkler og memoisering seg stabile mellom hvert sjekk, og skjermen
 * tegner bare om det som faktisk har kommet til eller falt bort.
 */

import { isActiveAt } from './schedule.js';

function activeList(list, date) {
    // Et felt som mangler eller har feil form skal ikke felle tavla; det er bare en tom rad.
    return Array.isArray(list) ? list.filter((element) => isActiveAt(element.schedule, date)) : [];
}

/** Samme form som `screen`, men med bare de elementene som har visningstid nå. */
export function activeScreen(screen, date) {
    const source = screen || {};
    return {
        top: activeList(source.top, date),
        middle: activeList(source.middle, date),
        bottom: activeList(source.bottom, date),
    };
}
