import { CheckIcon, ClockIcon, CloseIcon, QuestionIcon, ValidationExclamationIcon } from '@entur/icons';

import { healthColors } from '../health/healthColors';

/** Ett symbol per tilstand, så ingen må skille dem på fargen. `checking` har ingen. */
const SYMBOLS = {
    up: CheckIcon,
    down: CloseIcon,
    unreachable: ValidationExclamationIcon,
    unknown: QuestionIcon,
    maintenance: ClockIcon,
};

/**
 * Rundt merke med tilstanden til en helsesjekk eller en driftsmelding.
 *
 * Ringen skiller merket fra flaten når fyllet ikke gjør det (rødt på dyp rød,
 * grønt på mint). `ringColor` skal derfor være tekstfargen på flaten, som har
 * minst 4,5 i kontrast mot alle (`surfaces.test.mjs`).
 *
 * Merket er dekorativt for skjermlesere: tilstanden står med ord ved siden av.
 */
function HealthBadge({ state, size, ringColor }) {
    const { fill, symbol } = healthColors(state);
    const Symbol = SYMBOLS[state];

    return (
        <span
            aria-hidden="true"
            style={{
                boxSizing: 'border-box',
                flex: '0 0 auto',
                width: `${size}px`,
                height: `${size}px`,
                borderRadius: '50%',
                border: `${Math.max(2, Math.round(size * 0.05))}px solid ${ringColor}`,
                backgroundColor: fill,
                color: symbol,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            {Symbol && (
                // Ikonene er tegnet med tynne streker for en laptop. Streken
                // gjør dem tykke nok til å skilles fra andre siden av rommet.
                <Symbol size={Math.round(size * 0.58)} stroke="currentColor" strokeWidth={0.5} style={{ display: 'block' }} />
            )}
        </span>
    );
}

export default HealthBadge;
