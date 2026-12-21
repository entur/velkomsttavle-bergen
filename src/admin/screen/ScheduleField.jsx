import { useState } from 'react';
import { SmallAlertBox } from '@entur/alert';
import { TertiaryButton } from '@entur/button';
import { TextField } from '@entur/form';

import { scheduleFromDraft } from '../../boards/boardDraft';
import { describeSchedule } from '../../boards/schedule';
import { dayMonthFrom, monthDayFrom } from './dayMonth';

/** Ukedagene som brikker, 1 = mandag … 7 = søndag, som i dokumentet. */
const WEEKDAYS = [
    [1, 'Man'],
    [2, 'Tir'],
    [3, 'Ons'],
    [4, 'Tor'],
    [5, 'Fre'],
    [6, 'Lør'],
    [7, 'Søn'],
];

const EMPTY = { days: [], timeFrom: '', timeTo: '', periodFrom: '', periodTo: '' };

/**
 * Visningstiden for ett element: ukedager, klokkeslett og en periode. Hver del
 * er valgfri, og uten noe vises elementet alltid.
 *
 * Linja nederst viser visningstiden slik kortet vil vise den, mens man skriver.
 * Den regnes fra det samme `scheduleFromDraft` som kortet bruker, så en del som
 * ikke er ferdig skrevet, faller bort der også.
 */
function ScheduleField({ value, onChange, error }) {
    const schedule = value || EMPTY;

    function change(changes) {
        onChange({ ...schedule, ...changes });
    }

    function toggleDay(day) {
        const days = schedule.days.indexOf(day) === -1
            ? schedule.days.concat([day]).sort((a, b) => a - b)
            : schedule.days.filter((existing) => existing !== day);
        change({ days });
    }

    return (
        <fieldset className="schedule-field">
            <legend>Visningstider</legend>
            <div className="schedule-days" role="group" aria-label="Ukedager">
                {WEEKDAYS.map(([day, label]) => {
                    const on = schedule.days.indexOf(day) !== -1;
                    return (
                        <button
                            key={day}
                            type="button"
                            className={on ? 'day-chip day-chip--on' : 'day-chip'}
                            aria-pressed={on}
                            onClick={() => toggleDay(day)}
                        >
                            {label}
                        </button>
                    );
                })}
            </div>
            <div className="schedule-row">
                <TextField
                    label="Fra"
                    placeholder="12:00"
                    value={schedule.timeFrom}
                    onChange={(event) => change({ timeFrom: event.target.value })}
                />
                <TextField
                    label="Til"
                    placeholder="12:00"
                    value={schedule.timeTo}
                    onChange={(event) => change({ timeTo: event.target.value })}
                />
                <DayMonthField
                    label="Periode fra"
                    value={schedule.periodFrom}
                    onChange={(periodFrom) => change({ periodFrom })}
                />
                <DayMonthField
                    label="Periode til"
                    value={schedule.periodTo}
                    onChange={(periodTo) => change({ periodTo })}
                />
            </div>
            {error && <SmallAlertBox variant="negative">{error}</SmallAlertBox>}
            <div className="schedule-preview">
                <span>Vises: {describeSchedule(scheduleFromDraft(schedule))}</span>
                <TertiaryButton type="button" onClick={() => onChange({ ...EMPTY })}>Alltid</TertiaryButton>
            </div>
        </fieldset>
    );
}

/**
 * Én dato i perioden, skrevet som `DD.MM` og lagret som `MM-DD`.
 *
 * Feltet husker teksten slik den ble skrevet. Uten det ville «1.1» bli gjort
 * om til «01.01» mens man er på vei til «1.12», og markøren ville hoppe.
 * Endres verdien utenfra, for eksempel av «Alltid», tar feltet den nye verdien.
 * Når feltet mister fokus, vises datoen på fast form.
 */
function DayMonthField({ label, value, onChange }) {
    const [text, setText] = useState(() => dayMonthFrom(value));
    const [shown, setShown] = useState(value);

    // Verdien er endret utenfra, ikke av det som står i feltet: vis den.
    if (value !== shown) {
        setShown(value);
        if (monthDayFrom(text) !== value) {
            setText(dayMonthFrom(value));
        }
    }

    return (
        <TextField
            label={label}
            placeholder="DD.MM"
            value={text}
            onChange={(event) => {
                setText(event.target.value);
                onChange(monthDayFrom(event.target.value));
            }}
            onBlur={() => setText(dayMonthFrom(value))}
        />
    );
}

export default ScheduleField;
