/**
 * Hjelpeteksten under tittelen på et felt i admin. Egen fil uten JSX, så den
 * kan testes med `node --test`.
 */
import { scheduleFromDraft } from '../../boards/boardDraft.js';
import { isActiveAt } from '../../boards/schedule.js';

/**
 * «Karusell · 4 elementer, 3 vises nå». Tallet som vises nå regnes med samme
 * visningstid som kortene, så teksten og de grønne prikkene alltid stemmer.
 */
export function fieldHelp(field, elements, now) {
    if (field === 'bottom') {
        return 'Én stripe nederst';
    }
    const active = elements.filter((element) => isActiveAt(scheduleFromDraft(element.schedule), now)).length;
    const noun = elements.length === 1 ? 'element' : 'elementer';
    return `Karusell · ${elements.length} ${noun}, ${active} vises nå`;
}
