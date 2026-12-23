/**
 * Målene og fila til logoen øverst i toppfeltet.
 *
 * Uten JSX, slik at det kan testes med `node --test`. Logoen skal stå på de
 * samme pikslene uansett hva feltet viser, så målene finnes bare her, og det er
 * ikke noe å velge mellom. Før var området 36vh i velkomstbildet alene og 9.2vh
 * ellers, og da hoppet logoen når en visningstid begynte eller sluttet.
 *
 * Høyden er i vh, ikke i prosent av forelderen: ikke alle foreldrene har en
 * fast høyde, og da ville logoen fått ulik plass fra side til side.
 */
export const LOGO_AREA = '11.5vh';

/**
 * Høyden på bildefila, av området. Fila har luft rundt ordmerket, som bare
 * dekker rundt 65 % av bredden og 40 % av høyden. På høykant 1080×1920 blir
 * ordmerket 225 piksler bredt.
 *
 * Fila står nederst i området (`TopLogo`), ikke midt i. Julelysene i
 * velkomstbildet krever det: i full størrelse henger det en pære på hver side,
 * ned til 87 piksler fra toppen, og ordmerket er for bredt til å stå mellom
 * dem. Nå begynner det rundt 100 piksler ned, under pærene. Lufta nederst i fila
 * er avstanden til det som står under.
 */
export const LOGO_HEIGHT = '78%';

/** Hvit og korall på mørke flater, mørkeblå og korall på lyse. */
export function logoSrc(mode) {
    return mode === 'dark' ? '/logo.svg' : '/logo-on-light.svg';
}
