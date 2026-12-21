/**
 * Søket i illustrasjonsvelgeren: hvilke illustrasjoner som passer, gruppert
 * etter kategori.
 *
 * Egen fil uten JSX, så den kan testes med `node --test`.
 */
import { CATEGORY_LABELS, ILLUSTRATIONS } from '../../../illustrations/illustrations.js';

/**
 * Illustrasjonene som passer søket, gruppert etter kategori i rekkefølgen i
 * `labels` (`CATEGORY_LABELS`). Kategorier uten treff er ikke med.
 *
 * Søket treffer navnet og det norske kategorinavnet, uten å skille store og
 * små bokstaver. Navnene i katalogen er på engelsk, så uten kategorinavnet
 * ville «dyr» ikke funnet noe. Et tomt søk gir alt.
 */
export function filterIllustrations(query, illustrations = ILLUSTRATIONS, labels = CATEGORY_LABELS) {
    const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
    const groups = [];
    for (const category of Object.keys(labels)) {
        const label = labels[category];
        const categoryMatches = needle !== '' && label.toLowerCase().indexOf(needle) !== -1;
        const items = illustrations.filter((item) => item.category === category
            && (needle === '' || categoryMatches || item.name.toLowerCase().indexOf(needle) !== -1));
        if (items.length > 0) {
            groups.push({ category, label, items });
        }
    }
    return groups;
}
