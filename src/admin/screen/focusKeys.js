/**
 * Merkene kortene og «+ Legg til» får i `data-focus-key`, så `useFocusKey`
 * kan flytte fokus til dem etter at man har lagt til eller fjernet et element.
 * Tjenestene i driftsstatusen har egne merker, av samme grunn.
 */
export function cardFocusKey(id) {
    return `card:${id}`;
}

export function addFocusKey(field) {
    return `add:${field}`;
}

export const ADD_CHECK_FOCUS_KEY = 'add-check';

export function checkFocusKey(id) {
    return `check:${id}`;
}

export function moveCheckFocusKey(id, delta) {
    return `check-move:${id}:${delta}`;
}
