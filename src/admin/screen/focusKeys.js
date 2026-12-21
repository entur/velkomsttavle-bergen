/**
 * Merkene kortene og «+ Legg til» får i `data-focus-key`, så `ScreenEditor`
 * kan flytte fokus til dem etter at man har lagt til eller fjernet et element.
 */
export function cardFocusKey(id) {
    return `card:${id}`;
}

export function addFocusKey(field) {
    return `add:${field}`;
}
