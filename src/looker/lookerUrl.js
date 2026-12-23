/**
 * Adressen til en Looker-side, gjort om til den som kan bygges inn.
 *
 * Deles av valideringen i admin og normaliseringen på kiosken. Resultatet settes
 * sammen av delene som er godkjent, ikke av det noen limte inn, så tavla aldri
 * kan bygge inn noe annet enn en Looker-side.
 *
 * Tjenesten har byttet navn to ganger, og begge domenene er i bruk i lenker.
 * Google sender `lookerstudio` videre til `datastudio` (desember 2026), så
 * innbyggingsadressen lages på `datastudio`. Den vanlige adressen kan ikke
 * brukes: den svarer med `X-Frame-Options: DENY`.
 */
const EMBED_BASE = 'https://datastudio.google.com/embed/reporting/';
const HOSTS = ['datastudio.google.com', 'lookerstudio.google.com'];

/** Rapport-id-en, og siden hvis den er med. `/u/0/` er hvilken konto man var logget inn med. */
const PATH_PATTERN = /^\/(?:embed\/)?(?:u\/\d+\/)?reporting\/([\w-]{10,100})(?:\/page\/([\w-]{1,60}))?(?:\/edit)?\/?$/;
const SHARE_PATTERN = /^\/s\/[\w-]+\/?$/;

export function lookerEmbedUrl(value) {
    const url = lookerUrl(value);
    const match = url && PATH_PATTERN.exec(url.pathname);
    if (!match) {
        return null;
    }
    const [, report, page] = match;
    return EMBED_BASE + report + (page ? `/page/${page}` : '');
}

/** En kort delingslenke (`/s/…`) kan ikke bygges inn. Admin sier det med egne ord. */
export function isLookerShareLink(value) {
    const url = lookerUrl(value);
    return url !== null && SHARE_PATTERN.test(url.pathname);
}

/**
 * «Bygg inn rapport» i Looker gir en ferdig `<iframe>`, og det er lett å lime
 * inn hele. Bare adressen i `src` brukes; den godkjennes som alle andre.
 */
const IFRAME_PATTERN = /^<iframe\s[^>]*?\bsrc\s*=\s*["']([^"']*)["']/i;

function lookerUrl(value) {
    if (typeof value !== 'string') {
        return null;
    }
    const text = value.trim();
    const iframe = IFRAME_PATTERN.exec(text);
    const address = iframe ? iframe[1].trim() : text;
    if (!/^https:\/\//i.test(address)) {
        return null;
    }
    try {
        const url = new URL(address);
        // `host` har med porten, så en annen port enn standarden avvises også.
        return HOSTS.includes(url.host) && url.username === '' && url.password === '' ? url : null;
    } catch {
        return null;
    }
}
