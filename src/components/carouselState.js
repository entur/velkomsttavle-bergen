/**
 * Hvilken slide karusellen viser, og når den bytter, som ren regning.
 *
 * Uten React-import, slik at det kan testes med `node --test`, som
 * `rotation.mjs`. `Carousel` er en `useEffect` med et intervall rundt `step`.
 *
 * Tilstanden er `{ elapsed, id, order }`:
 * - `elapsed` er ms vist av sliden som står nå
 * - `id` er sliden som står nå
 * - `order` er id-ene slik lista så ut ved forrige steg
 *
 * Sliden følges med id, ikke med plass i lista. `App` regner ut de aktive
 * elementene hvert 30. sekund og gir da en ny liste. Er id-ene de samme, skal
 * hverken sliden eller nedtellinga merke noe.
 *
 * `order` er der for å finne neste slide når den som vises, faller bort. Plassen
 * den sto på holder ikke: forsvinner A og B fra [A, B, C, D] mens B vises, står
 * D på Bs gamle plass, men det er C som kom etter B.
 */
import { advance } from './rotation.mjs';

/** Tilstanden før karusellen har vist noe. */
export function initialCarouselState(ids) {
    return { elapsed: 0, id: ids.length > 0 ? ids[0] : null, order: ids };
}

/**
 * Plassen i `ids` til sliden som skal vises. Finnes ikke id-en lenger, er det
 * den første som sto etter den i forrige rekkefølge og som fortsatt finnes,
 * rundt til starten om nødvendig. Er ingen av dem igjen, er det den første.
 *
 * Forutsetter at `ids` ikke er tom.
 */
export function currentIndex(state, ids) {
    const found = ids.indexOf(state.id);
    if (found !== -1) {
        return found;
    }
    const order = state.order || [];
    const was = order.indexOf(state.id);
    if (was !== -1) {
        for (let offset = 1; offset < order.length; offset += 1) {
            const candidate = ids.indexOf(order[(was + offset) % order.length]);
            if (candidate !== -1) {
                return candidate;
            }
        }
    }
    return 0;
}

/**
 * Neste tilstand etter `tick` ms. Gir den SAMME tilstanden tilbake når ingenting
 * har endret seg, slik at kalleren kan la være å sette tilstand — ellers ville
 * en karusell med én slide tegnet om ti ganger i sekundet i evigheten.
 */
export function step(state, ids, { tick, duration }) {
    if (ids.length === 0) {
        return state;
    }
    const index = currentIndex(state, ids);
    let next;
    if (ids[index] !== state.id) {
        // Sliden som ble vist, finnes ikke lenger. Den som tar over, får en
        // hel visning fra start.
        next = { elapsed: 0, id: ids[index], order: ids };
    } else {
        const advanced = advance({ elapsed: state.elapsed, index }, { tick, duration, count: ids.length });
        next = { elapsed: advanced.elapsed, id: ids[advanced.index], order: ids };
    }
    if (next.elapsed === state.elapsed && next.id === state.id && sameIds(next.order, state.order)) {
        return state;
    }
    return next;
}

/** Hvor langt sliden som vises, har kommet, fra 0 til 1. */
export function progressOf(state, ids, duration) {
    if (ids.length === 0) {
        return 0;
    }
    return ids[currentIndex(state, ids)] === state.id ? state.elapsed / duration : 0;
}

function sameIds(a, b) {
    if (a === b) {
        return true;
    }
    if (!a || !b || a.length !== b.length) {
        return false;
    }
    for (let i = 0; i < a.length; i += 1) {
        if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
}
