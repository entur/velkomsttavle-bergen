import { SmallAlertBox } from '@entur/alert';
import { Checkbox, Radio, RadioGroup, TextField } from '@entur/form';

import SeasonsField from './SeasonsField';
import { GREETING_TEXT_MAX_LENGTH } from '../../../boards/boardConfig';
import { DAY_LABELS } from '../../../boards/openingHours';

/**
 * Velkomstbildet: hilsenen, åpningstidene, dyret og årstidene.
 *
 * Stedsnavnet står ikke her, men under «Innstillinger». Det hører til tavla
 * og ikke til elementet, og overskriften det lager, står der uansett hva som
 * er valgt her.
 */
function WelcomeFields({ element, errors, onChange }) {
    function changeDay(dayKey, changes) {
        onChange({
            days: element.days.map((day) => (day.day === dayKey ? { ...day, ...changes } : day)),
        });
    }

    return (
        <>
            <div className="type-fields__group">
                <RadioGroup
                    name={`greeting-${element.id}`}
                    label="Hilsen"
                    value={element.greetingMode}
                    onChange={(event) => onChange({ greetingMode: event.target.value })}
                >
                    <Radio value="auto">Automatisk hilsen etter klokka og ukedagen</Radio>
                    <Radio value="text">Egen tekst</Radio>
                    <Radio value="none">Ingen hilsen</Radio>
                </RadioGroup>
                {element.greetingMode === 'text' && (
                    <div className="type-fields__indent">
                        <TextField
                            label="Tekst"
                            value={element.greetingText}
                            maxLength={GREETING_TEXT_MAX_LENGTH}
                            onChange={(event) => onChange({ greetingText: event.target.value })}
                            variant={errors.greetingText ? 'negative' : undefined}
                            feedback={errors.greetingText}
                        />
                    </div>
                )}
            </div>

            <div className="type-fields__group">
                <Checkbox
                    checked={element.openingHoursEnabled}
                    onChange={(event) => onChange({ openingHoursEnabled: event.target.checked })}
                >
                    Åpningstider
                </Checkbox>
                {element.openingHoursEnabled && (
                    <div className="type-fields__indent opening-hours">
                        {element.days.map((day) => (
                            <div key={day.day} className="opening-hours__day">
                                <span className="opening-hours__name">{DAY_LABELS[day.day]}</span>
                                <Checkbox
                                    checked={!day.closed}
                                    onChange={(event) => changeDay(day.day, event.target.checked
                                        ? { closed: false, opens: day.opens ?? '08:00', closes: day.closes ?? '16:00' }
                                        : { closed: true })}
                                >
                                    Åpent
                                </Checkbox>
                                {!day.closed && (
                                    <>
                                        <TextField
                                            label="Fra"
                                            type="time"
                                            value={day.opens ?? ''}
                                            onChange={(event) => changeDay(day.day, { opens: event.target.value })}
                                        />
                                        <TextField
                                            label="Til"
                                            type="time"
                                            value={day.closes ?? ''}
                                            onChange={(event) => changeDay(day.day, { closes: event.target.value })}
                                        />
                                    </>
                                )}
                            </div>
                        ))}
                        {errors.openingHours && (
                            <SmallAlertBox variant="negative">{errors.openingHours}</SmallAlertBox>
                        )}
                    </div>
                )}
            </div>

            <div>
                <Checkbox
                    checked={element.showAnimal}
                    onChange={(event) => onChange({ showAnimal: event.target.checked })}
                >
                    Vis dyr ved velkomstmeldingen
                </Checkbox>
            </div>

            <SeasonsField
                value={element.seasons}
                onChange={(seasons) => onChange({ seasons })}
                error={errors.seasons}
            />
        </>
    );
}

export default WelcomeFields;
