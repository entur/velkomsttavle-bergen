import { useEffect, useState } from 'react';
import { SecondaryButton } from '@entur/button';
import { Paragraph } from '@entur/typography';

import ElementCard from './ElementCard';
import FormSection from '../FormSection';
import SurfacePicker from '../SurfacePicker';
import { FIELD_LIMITS, MODULE_LABELS } from '../../boards/boardConfig';
import { errorsFor, hasErrors } from '../../boards/boardValidation';
import { fieldHelp } from './fieldHelp';
import { addFocusKey } from './focusKeys';

/**
 * Ett felt på skjermen: kortene i en vannrett rad, skjemaet for kortet som er
 * åpent, og fargevelgeren for flaten.
 *
 * Rekkefølgen på kortene er rekkefølgen på skjermen. Det siste kortet er
 * «+ Legg til». Menyen det åpner står under raden og ikke over kortene: raden
 * blar sideveis, og alt som stikker ut av den, blir klippet bort.
 *
 * Bunnstripa har høyst ett kort. Er den tom, heter det siste kortet «Velg».
 * Står det noe der, er kortet borte, og man fjerner elementet for å velge et
 * annet.
 */
function FieldSection({
    field,
    title,
    sectionRef,
    elements,
    available,
    errors,
    now,
    selectedId,
    surface,
    editor,
    onSelect,
    onMove,
    onAdd,
}) {
    const [menuOpen, setMenuOpen] = useState(false);
    const isBottom = field === 'bottom';
    const showAddCard = !isBottom || elements.length === 0;

    // Menyen lukkes når det ikke er noe igjen å legge til, så den ikke står
    // tom og åpen.
    useEffect(() => {
        if (available.length === 0) {
            setMenuOpen(false);
        }
    }, [available.length]);

    function add(type) {
        setMenuOpen(false);
        onAdd(type);
    }

    return (
        <div ref={sectionRef} className="field-section">
            <FormSection title={title} help={fieldHelp(field, elements, now)}>
                <div className="card-row">
                    {elements.map((element, index) => (
                        <ElementCard
                            key={element.id}
                            element={element}
                            now={now}
                            selected={element.id === selectedId}
                            hasErrors={hasErrors(errorsFor(errors, element.id))}
                            movable={!isBottom}
                            isFirst={index === 0}
                            isLast={index === elements.length - 1}
                            onSelect={() => onSelect(element.id === selectedId ? null : element.id)}
                            onMove={(delta) => onMove(element.id, delta)}
                        />
                    ))}
                    {showAddCard && (
                        <button
                            type="button"
                            className="add-card"
                            data-focus-key={addFocusKey(field)}
                            aria-expanded={menuOpen}
                            disabled={available.length === 0}
                            onClick={() => setMenuOpen((open) => !open)}
                        >
                            {isBottom ? 'Velg' : '+ Legg til'}
                        </button>
                    )}
                </div>

                {showAddCard && available.length === 0 && (
                    <Paragraph margin="none">{emptyReason(field, elements.length)}</Paragraph>
                )}

                {menuOpen && (
                    <div className="add-menu" role="group" aria-label={`Legg til i ${title}`}>
                        <span className="add-menu__label">Legg til:</span>
                        {available.map((type) => (
                            <SecondaryButton key={type} type="button" size="small" onClick={() => add(type)}>
                                {MODULE_LABELS[type]}
                            </SecondaryButton>
                        ))}
                    </div>
                )}

                {editor}

                <SurfacePicker
                    name={surface.name}
                    label={surface.label}
                    value={surface.value}
                    onChange={surface.onChange}
                    error={surface.error}
                />
            </FormSection>
        </div>
    );
}

/**
 * Hvorfor det ikke er noe å legge til. Et fullt felt og en type som står et
 * annet sted, er de eneste grunnene `availableTypes` har.
 */
function emptyReason(field, count) {
    if (count >= FIELD_LIMITS[field]) {
        return 'Feltet er fullt. Fjern et element for å legge til et nytt.';
    }
    return 'Det som kan stå her, står allerede et annet sted på skjermen.';
}

export default FieldSection;
