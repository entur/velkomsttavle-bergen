/**
 * Valgene i admin: tjenestene på status.entur.org i gruppene de står i der.
 *
 * Grupper i alfabetisk rekkefølge, så de uten gruppe, og til slutt de valgte som
 * ikke finnes lenger. De siste må vises, ellers kan de aldri velges bort.
 * `available` er `null` før svaret har kommet, og da vises de valgte alene.
 */
export function componentChoices(available, selected) {
    if (available === null) {
        return selected.length === 0 ? [] : [{ label: 'Valgte tjenester', components: selected.map(choice) }];
    }
    const groups = new Map();
    const alone = [];
    for (const component of available) {
        if (component.group === null) {
            alone.push(choice(component));
        } else {
            groups.set(component.group, (groups.get(component.group) || []).concat(choice(component)));
        }
    }
    const known = new Set(available.map((component) => component.id));
    const gone = selected.filter((component) => !known.has(component.id)).map(choice);
    return [
        ...[...groups.keys()].sort(compare).map((label) => ({ label, components: groups.get(label).sort(byName) })),
        { label: 'Andre', components: alone.sort(byName) },
        { label: 'Finnes ikke lenger på status.entur.org', components: gone },
    ].filter((group) => group.components.length > 0);
}

/** Legger til eller fjerner én tjeneste. Navnet er det den har nå. */
export function toggleComponent(selected, component, checked) {
    const others = selected.filter((other) => other.id !== component.id);
    return checked ? others.concat(choice(component)) : others;
}

function choice({ id, name }) {
    return { id, name };
}

function byName(a, b) {
    return compare(a.name, b.name);
}

function compare(a, b) {
    return a.localeCompare(b, 'nb');
}
