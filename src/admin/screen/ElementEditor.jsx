import { SmallAlertBox } from '@entur/alert';
import { TertiaryButton } from '@entur/button';
import { Heading4, Paragraph } from '@entur/typography';

import AdventDoorsField from '../AdventDoorsField';
import AdventResults from '../AdventResults';
import StopPlaceField from '../StopPlaceField';
import WeatherFields from '../WeatherFields';
import ScheduleField from './ScheduleField';
import LookerFields from './fields/LookerFields';
import StatusFields from './fields/StatusFields';
import StatuspageFields from './fields/StatuspageFields';
import TextFields from './fields/TextFields';
import WelcomeFields from './fields/WelcomeFields';
import { MODULE_LABELS } from '../../boards/boardConfig';
import { FLOORPLAN_LABELS } from '../../boards/boardDraft';

/**
 * Skjemaet for ett element. Det åpner seg under raden med kort, i samme felt
 * som kortet (skisse A), og bare ett skjema er åpent om gangen på hele siden.
 *
 * Skjemaet velges ut fra `element.type`, og alle endringer går ut som
 * `onChange(changes)`, som flettes inn i elementet med `updateElement`.
 * Visningstiden og lister som lukene sendes derfor inn hele.
 *
 * Typens felt står først, så visningstiden, og «Fjern element» sist.
 */
function ElementEditor({ boardId, adventWinner, onAdventDraw, element, errors, onChange, onRemove }) {
    return (
        <div className="element-editor" aria-label={`Rediger ${MODULE_LABELS[element.type]}`} role="region">
            <Heading4 margin="none">{MODULE_LABELS[element.type]}</Heading4>
            <TypeFields
                boardId={boardId}
                adventWinner={adventWinner}
                onAdventDraw={onAdventDraw}
                element={element}
                errors={errors}
                onChange={onChange}
            />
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

function TypeFields({ boardId, adventWinner, onAdventDraw, element, errors, onChange }) {
    switch (element.type) {
    case 'status':
        return <StatusFields element={element} errors={errors} onChange={onChange} />;
    case 'looker':
        return <LookerFields element={element} errors={errors} onChange={onChange} />;
    case 'statuspage':
        return <StatuspageFields element={element} errors={errors} onChange={onChange} />;
    case 'welcome':
        return <WelcomeFields element={element} errors={errors} onChange={onChange} />;
    case 'text':
        return <TextFields element={element} errors={errors} onChange={onChange} />;
    case 'weather':
        return <WeatherFields element={element} errors={errors} onChange={onChange} />;
    case 'floorplan':
        // Repoet har én plantegning, så det er ingenting å velge. Feilen kan
        // bare komme av et dokument med en plan som ikke finnes lenger.
        return (
            <>
                <Paragraph margin="none">Plantegning: {FLOORPLAN_LABELS[element.plan] || element.plan}</Paragraph>
                {errors.floorplan && <SmallAlertBox variant="negative">{errors.floorplan}</SmallAlertBox>}
            </>
        );
    case 'departures':
        return (
            <StopPlaceField
                value={{ id: element.stopPlaceId, name: element.stopPlaceName }}
                onChange={(stopPlace) => onChange({ stopPlaceId: stopPlace.id, stopPlaceName: stopPlace.name })}
                error={errors.stopPlace}
            />
        );
    case 'advent':
        return (
            <>
                <AdventDoorsField element={element} errors={errors} onChange={onChange} />
                <AdventResults boardId={boardId} winner={adventWinner} onDraw={onAdventDraw} />
            </>
        );
    default:
        return null;
    }
}

export default ElementEditor;
