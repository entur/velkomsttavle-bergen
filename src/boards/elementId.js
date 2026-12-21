/**
 * Id-en et nytt element får i admin.
 *
 * Tilfeldig og ikke et løpenummer: to admin-faner som legger til hvert sitt
 * element, skal ikke kunne gi samme id. Åtte tegn fra 36 gir rundt 2,8 billioner
 * mulige id-er, og en tavle har høyst 25 elementer. Skulle to likevel kollidere,
 * gir normaliseringen den ene et tall bak (`uniqueId` i boardConfig).
 *
 * `crypto.getRandomValues` finnes globalt i Chromium 85 og i Node fra 19, så
 * fila kan testes med `node --test` uten import.
 */
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const LENGTH = 8;

export function newElementId() {
    const bytes = crypto.getRandomValues(new Uint8Array(LENGTH));
    let id = '';
    for (let i = 0; i < LENGTH; i += 1) {
        // 256 er ikke delelig med 36, så de første fire tegnene kommer litt
        // oftere. Id-en skal bare være unik, ikke jevnt fordelt.
        id += ALPHABET[bytes[i] % ALPHABET.length];
    }
    return id;
}
