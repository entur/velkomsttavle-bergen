/**
 * Målene og fila til logoen øverst i toppfeltet.
 *
 * Uten JSX, slik at det kan testes med `node --test`. Logoen skal stå på de
 * samme pikslene på alle sidene i feltet, så målene finnes bare her.
 *
 * Begge høydene er i vh, ikke i prosent av forelderen: ikke alle foreldrene
 * har en fast høyde, og da ville logoen fått ulik plass fra side til side.
 */
export const LOGO_AREA = '36vh';
/** 22 % av toppfeltet på 42vh (`TOP_FIELD_HEIGHT` i TopField.jsx). */
export const COMPACT_LOGO_AREA = '9.2vh';

export function logoArea(compact) {
    return compact ? COMPACT_LOGO_AREA : LOGO_AREA;
}

/** Hvit og korall på mørke flater, mørkeblå og korall på lyse. */
export function logoSrc(mode) {
    return mode === 'dark' ? '/logo.svg' : '/logo-on-light.svg';
}
