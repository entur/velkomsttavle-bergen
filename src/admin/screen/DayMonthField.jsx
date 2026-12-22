import { useState } from 'react';
import { TextField } from '@entur/form';

import { dayMonthFrom, monthDayFrom } from './dayMonth';

/**
 * Én dato, skrevet som `DD.MM` og lagret som `MM-DD`. Brukes av perioden i
 * visningstiden og av årstidene til velkomstbildet.
 *
 * Feltet husker teksten slik den ble skrevet. Uten det ville «1.1» bli gjort
 * om til «01.01» mens man er på vei til «1.12», og markøren ville hoppe.
 * Endres verdien utenfra, for eksempel av «Alltid» eller «Tilbakestill», tar
 * feltet den nye verdien. Når feltet mister fokus, vises datoen på fast form.
 */
function DayMonthField({ label, value, onChange, variant }) {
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
            variant={variant}
            onChange={(event) => {
                setText(event.target.value);
                onChange(monthDayFrom(event.target.value));
            }}
            onBlur={() => setText(dayMonthFrom(value))}
        />
    );
}

export default DayMonthField;
