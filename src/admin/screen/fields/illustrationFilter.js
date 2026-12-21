/**
 * Søket i illustrasjonsvelgeren: hvilke illustrasjoner som passer, gruppert
 * etter kategori.
 *
 * Egen fil uten JSX, så den kan testes med `node --test`.
 */
import { CATEGORY_LABELS, ILLUSTRATIONS, OTHER_CATEGORY_LABEL } from '../../../illustrations/illustrations.js';

/** Gruppen for kategorier uten norsk navn. Ikke en kategori i katalogen. */
export const OTHER_CATEGORY = 'annet';

/**
 * Illustrasjonene som passer søket, gruppert etter kategori i rekkefølgen i
 * `labels` (`CATEGORY_LABELS`). Kategorier uten treff er ikke med.
 *
 * Illustrasjoner i en kategori som ikke står i `labels`, samles i én gruppe,
 * «Annet», sist. Katalogen synkes ukentlig, og en ny kategori i
 * designsystemet skal ikke skjule illustrasjonene sine.
 *
 * Søket treffer navnet og det norske kategorinavnet, uten å skille store og
 * små bokstaver. Navnene i katalogen er på engelsk, så uten kategorinavnet
 * ville «dyr» ikke funnet noe. Et tomt søk gir alt.
 */
export function filterIllustrations(query, illustrations = ILLUSTRATIONS, labels = CATEGORY_LABELS) {
    const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
    const known = (item) => Object.prototype.hasOwnProperty.call(labels, item.category);
    const sections = Object.keys(labels).map((category) => ({
        category,
        label: labels[category],
        all: illustrations.filter((item) => item.category === category),
    }));
    sections.push({
        category: OTHER_CATEGORY,
        label: OTHER_CATEGORY_LABEL,
        all: illustrations.filter((item) => !known(item)),
    });
    const groups = [];
    for (const { category, label, all } of sections) {
        const categoryMatches = needle !== '' && label.toLowerCase().indexOf(needle) !== -1;
        const items = all.filter((item) => needle === '' || categoryMatches
            || item.name.toLowerCase().indexOf(needle) !== -1);
        if (items.length > 0) {
            groups.push({ category, label, items });
        }
    }
    return groups;
}

/**
 * Id-en til overskriften for en gruppe. Kategoriene kan ha mellomrom
 * («Front page»), og `aria-labelledby` leser mellomrom som skille mellom
 * flere id-er.
 */
export function groupHeadingId(category) {
    const slug = String(category).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return `illustrasjoner-${slug}`;
}
