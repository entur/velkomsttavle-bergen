/**
 * Svaret admin får når en adresse testes, ut fra resultatet fra `fetchHealth`.
 *
 * Et godt svar uten status er en advarsel her, selv om skjermen viser det som
 * oppe: en innloggingsside svarer også 200, og den som skriver inn adressen,
 * er den eneste som kan se at den er feil.
 */
export function healthTestMessage({ state, hasStatus, components }) {
    if (state === 'up') {
        return hasStatus
            ? { variant: 'success', text: 'Oppe' }
            : { variant: 'warning', text: 'Svarer, men svaret mangler status. Sjekk at adressen er helsesjekken.' };
    }
    if (state === 'down') {
        return { variant: 'negative', text: components.length ? `Nede: ${components.join(', ')}` : 'Nede' };
    }
    if (state === 'unknown') {
        return { variant: 'warning', text: 'Svarer, men med ukjent status' };
    }
    // Nettleseren sier ikke om det var CORS eller nettet som stoppet svaret
    return { variant: 'negative', text: 'Svarer ikke til nettlesere (CORS eller nett)' };
}
