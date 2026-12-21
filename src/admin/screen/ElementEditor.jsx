import { TertiaryButton } from '@entur/button';
import { Heading4 } from '@entur/typography';

import ScheduleField from './ScheduleField';
import { MODULE_LABELS } from '../../boards/boardConfig';

/**
 * Skjemaet for ett element. Det åpner seg under raden med kort, i samme felt
 * som kortet (skisse A), og bare ett skjema er åpent om gangen på hele siden.
 *
 * Skjemaet velges ut fra `element.type`, og alle endringer går ut som
 * `onChange(changes)`, som flettes inn i elementet med `updateElement`.
 * Visningstiden sendes derfor inn hel.
 *
 * Overgang: skjemaene for hver type kommer i neste steg. Til da står bare
 * visningstiden og «Fjern element» her. Feltene typen krever, sier
 * lagringslinja fra om.
 */
function ElementEditor({ element, errors, onChange, onRemove }) {
    return (
        <div className="element-editor" aria-label={`Rediger ${MODULE_LABELS[element.type]}`} role="region">
            <Heading4 margin="none">{MODULE_LABELS[element.type]}</Heading4>
            <ScheduleField
                value={element.schedule}
                onChange={(schedule) => onChange({ schedule })}
                error={errors.schedule}
            />
            <div>
                <TertiaryButton type="button" onClick={onRemove}>Fjern element</TertiaryButton>
            </div>
        </div>
    );
}

export default ElementEditor;
