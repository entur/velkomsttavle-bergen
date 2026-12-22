import { useEffect, useRef, useState } from 'react';

import ElementEditor from './ElementEditor';
import FieldSection from './FieldSection';
import ScreenMap from './ScreenMap';
import { addFocusKey, cardFocusKey } from './focusKeys';
import {
    addElement,
    availableTypes,
    moveElement,
    newElementId,
    removeElement,
    updateElement,
} from '../../boards/boardDraft';
import { errorsFor } from '../../boards/boardValidation';
import { networkNow } from '../../time/networkClock';

/**
 * Feltene på skjermen, ovenfra og ned, og flaten hvert av dem velger.
 *
 * `middleSurface` har ingen velger: ingenting på skjermen leser den, og den
 * lagres uendret. `topSurface` er flaten bak tekstsidene i toppen;
 * velkomstbildet har sin egen himmel.
 */
const FIELD_SECTIONS = [
    { field: 'top', title: 'Toppen', short: 'Topp', ratio: 4, surfaceName: 'topSurface', surfaceLabel: 'Farge bak tekstsidene' },
    { field: 'middle', title: 'Midten', short: 'Midt', ratio: 5, surfaceName: 'carouselSurface', surfaceLabel: 'Farge på karusellen' },
    { field: 'bottom', title: 'Bunnstripa', short: 'Bunn', ratio: 1, surfaceName: 'bottomSurface', surfaceLabel: 'Farge på bunnstripa' },
];

/** Prikkene og «vises nå» regnes på nytt hvert halve minutt, så de følger klokka. */
const NOW_INTERVAL_MS = 30 * 1000;

/**
 * Skjermen-fanen: kartet til venstre og de tre feltene til høyre.
 *
 * Draften eies av `BoardConfigForm`, som også lagrer. Her sendes alle endringer
 * ut som en funksjon av draften (`onChange(draft => ...)`), ikke som en ny
 * draft. Fasitene til julekalenderen flettes inn i draften når de er hentet,
 * og en endring regnet ut fra en draft fra før det, ville tatt dem bort igjen.
 *
 * Hvilket kort som er åpent, eies også av `BoardConfigForm`: lagringen åpner
 * det første kortet med feil. Det samme gjør vinneren av julekalenderen
 * (`adventWinner`), som må overleve at kortet lukkes.
 */
function ScreenEditor({
    boardId, draft, errors, selected, adventWinner, onSelect, onChange, onSurfaceChange, onAdventDraw,
}) {
    const [now, setNow] = useState(() => networkNow());
    const [focusTarget, setFocusTarget] = useState(null);
    const sections = useRef({});
    const root = useRef(null);

    useEffect(() => {
        const timer = setInterval(() => setNow(networkNow()), NOW_INTERVAL_MS);
        return () => clearInterval(timer);
    }, []);

    // Når lagringen åpner et kort med feil, blas feltet fram. `scroll` er et
    // nytt tall for hver lagring, så feltet blas fram også når kortet allerede
    // var åpent. Kort man trykker på selv, står der man er, og blas ikke.
    const scrollTo = selected && selected.scroll ? `${selected.field}.${selected.scroll}` : null;
    useEffect(() => {
        if (scrollTo) {
            goTo(scrollTo.split('.')[0]);
        }
    }, [scrollTo]);

    function goTo(field) {
        const node = sections.current[field];
        if (node) {
            node.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    // Fokus etter «Legg til» og «Fjern element». Knappen man trykket på,
    // forsvinner i begge tilfeller, og uten dette havner fokus øverst på siden.
    // Målet settes som et nytt objekt hver gang, så effekten kjører også når
    // det er samme kort som sist.
    useEffect(() => {
        if (!focusTarget || !root.current) {
            return;
        }
        const nodes = root.current.querySelectorAll('[data-focus-key]');
        for (let i = 0; i < nodes.length; i += 1) {
            if (nodes[i].getAttribute('data-focus-key') === focusTarget.key) {
                nodes[i].focus();
                return;
            }
        }
    }, [focusTarget]);

    function add(field, type) {
        // Id-en lages her, så det nye kortet kan åpnes og få fokus med en gang.
        const id = newElementId();
        onChange((current) => addElement(current, field, type, { year: networkNow().getFullYear(), id }));
        onSelect({ field, id });
        setFocusTarget({ key: cardFocusKey(id) });
    }

    /**
     * Fokus går til kortet til høyre for det som ble fjernet, eller til
     * venstre om det var det siste. Var det det eneste, går fokus til
     * «+ Legg til».
     */
    function remove(field, id) {
        const list = draft.screen[field];
        const index = list.findIndex((element) => element.id === id);
        const neighbour = list[index + 1] || list[index - 1];
        onChange((current) => removeElement(current, field, id));
        onSelect(null);
        setFocusTarget({ key: neighbour ? cardFocusKey(neighbour.id) : addFocusKey(field) });
    }

    return (
        <div ref={root} className="screen-editor">
            <ScreenMap
                fields={FIELD_SECTIONS.map((section) => ({
                    field: section.field,
                    short: section.short,
                    ratio: section.ratio,
                    surface: draft[section.surfaceName],
                }))}
                activeField={selected ? selected.field : null}
                onGo={goTo}
            />
            <div className="screen-editor__fields">
                {FIELD_SECTIONS.map((section) => {
                    const { field } = section;
                    const elements = draft.screen[field];
                    const open = selected && selected.field === field
                        ? elements.find((element) => element.id === selected.id)
                        : null;
                    return (
                        <FieldSection
                            key={field}
                            field={field}
                            title={section.title}
                            sectionRef={(node) => {
                                sections.current[field] = node;
                            }}
                            elements={elements}
                            available={availableTypes(draft, field)}
                            errors={errors}
                            now={now}
                            selectedId={open ? open.id : null}
                            surface={{
                                name: section.surfaceName,
                                label: section.surfaceLabel,
                                value: draft[section.surfaceName],
                                onChange: (surface) => onSurfaceChange(section.surfaceName, surface),
                                error: errors[section.surfaceName],
                            }}
                            editor={open && (
                                <ElementEditor
                                    key={open.id}
                                    boardId={boardId}
                                    adventWinner={adventWinner}
                                    onAdventDraw={onAdventDraw}
                                    element={open}
                                    errors={errorsFor(errors, open.id)}
                                    onChange={(changes) => onChange((current) => updateElement(current, field, open.id, changes))}
                                    onRemove={() => remove(field, open.id)}
                                />
                            )}
                            onSelect={(id) => onSelect(id === null ? null : { field, id })}
                            onMove={(id, delta) => onChange((current) => moveElement(current, field, id, delta))}
                            onAdd={(type) => add(field, type)}
                        />
                    );
                })}
            </div>
        </div>
    );
}

export default ScreenEditor;
