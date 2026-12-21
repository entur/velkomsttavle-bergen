import { IconButton } from '@entur/button';
import { LeftArrowIcon, RightArrowIcon } from '@entur/icons';

import { MODULE_LABELS } from '../../boards/boardConfig';
import { elementSummary, scheduleFromDraft } from '../../boards/boardDraft';
import { describeSchedule, isActiveAt } from '../../boards/schedule';
import { cardFocusKey } from './focusKeys';

/**
 * Ett element som kort i raden: typen, det viktigste innholdet, visningstiden i
 * kortform og en prikk som er grønn når elementet vises på skjermen nå.
 *
 * Kortet er to ting: en knapp som åpner skjemaet, og pilene som flytter det.
 * Pilene står utenfor knappen, fordi en knapp i en knapp ikke er lov i HTML og
 * skjermlesere ikke finner fram til den indre.
 *
 * Rød ramme betyr at elementet har feil som stopper lagringen. Koral ring betyr
 * at skjemaet for kortet er åpent. Kortet kan ha begge.
 *
 * I bunnstripa er det bare ett kort, så der er pilene borte (`movable`).
 */
function ElementCard({ element, now, selected, hasErrors, movable, isFirst, isLast, onSelect, onMove }) {
    const label = MODULE_LABELS[element.type];
    const schedule = scheduleFromDraft(element.schedule);
    const active = isActiveAt(schedule, now);
    const classes = ['element-card'];
    if (selected) classes.push('element-card--selected');
    if (hasErrors) classes.push('element-card--error');

    return (
        <div className={classes.join(' ')}>
            <button
                type="button"
                className="element-card__open"
                data-focus-key={cardFocusKey(element.id)}
                aria-expanded={selected}
                onClick={onSelect}
            >
                <span
                    className={active ? 'element-card__dot element-card__dot--on' : 'element-card__dot'}
                    title={active ? 'Vises nå' : 'Vises ikke nå'}
                />
                <span className="element-card__type">{label}</span>
                <span className="element-card__summary">{elementSummary(element, { now })}</span>
                <span className="element-card__when">{describeSchedule(schedule)}</span>
                <span className="visually-hidden">
                    {active ? 'Vises nå.' : 'Vises ikke nå.'}
                    {hasErrors ? ' Har feil.' : ''}
                </span>
            </button>
            {movable && (
                <div className="element-card__move">
                    <IconButton
                        type="button"
                        size="small"
                        aria-label={`Flytt ${label} til venstre`}
                        disabled={isFirst}
                        onClick={() => onMove(-1)}
                    >
                        <LeftArrowIcon aria-hidden="true" />
                    </IconButton>
                    <IconButton
                        type="button"
                        size="small"
                        aria-label={`Flytt ${label} til høyre`}
                        disabled={isLast}
                        onClick={() => onMove(1)}
                    >
                        <RightArrowIcon aria-hidden="true" />
                    </IconButton>
                </div>
            )}
        </div>
    );
}

export default ElementCard;
