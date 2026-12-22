/**
 * Adressen til en helsesjekk. Deles av valideringen i admin og
 * normaliseringen på kiosken, så de to aldri kan være uenige om hva som er
 * gyldig.
 */
export const HEALTH_URL_MAX_LENGTH = 300;

export function isHealthUrl(value) {
    // `new URL` godtar også «https:api.entur.io», men fetch på en https-side
    // leser det som en sti på kioskens eget domene. Derfor kreves skråstrekene.
    if (typeof value !== 'string' || value.length > HEALTH_URL_MAX_LENGTH || !/^https:\/\//i.test(value)) {
        return false;
    }
    try {
        const url = new URL(value);
        // Dokumentet er offentlig lesbart, så en adresse med passord i ville
        // lagt passordet ut for alle.
        return url.protocol === 'https:' && url.username === '' && url.password === '';
    } catch {
        return false;
    }
}
