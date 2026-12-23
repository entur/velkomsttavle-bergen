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
 * En gammel ramme lastes i det øyeblikket den skjules (`justHidden`). Da er det
 * minst én hel visning til den skal fram igjen. Å laste den når som helst mens
 * den er skjult, holder ikke: da kunne den komme fram halvlastet.
 *
 * Er siden alene i feltet, blir den aldri skjult, og da lastes den mens den vises.
 */
export function shouldReload({ ageMs, justHidden, alone }) {
    return ageMs >= LOOKER_MAX_AGE_MS && (justHidden || alone);
}

/**
 * Om nettet virker nå. Spør vårt eget domene, for svaret fra Google kan ikke
 * leses herfra. En ramme som lastes uten nett, viser nettleserens feilside, og
 * da er de gamle tallene bedre.
 */
export async function isOnline({ fetchImpl = fetch } = {}) {
    try {
        const response = await fetchImpl('/', { method: 'HEAD', cache: 'no-store' });
        return response.ok;
    } catch {
        return false;
    }
}
