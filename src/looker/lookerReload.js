/**
 * Når en innebygd Looker-side skal lastes på nytt.
 *
 * Rammen blir stående montert mellom visningene, fordi rapporten bruker opptil
 * tjue sekunder på å laste. En innebygd rapport henter ikke nye tall av seg
 * selv, og tavla laster seg aldri på nytt, så uten dette ville tallene blitt
 * stående i ukevis.
 */
export const LOOKER_MAX_AGE_MS = 30 * 60 * 1000;

/**
 * En gammel ramme lastes mens den er skjult, så ingen ser den laste. Er siden
 * alene i feltet, blir den aldri skjult, og da lastes den mens den vises.
 */
export function shouldReload({ ageMs, active, alone }) {
    return ageMs >= LOOKER_MAX_AGE_MS && (!active || alone);
}
