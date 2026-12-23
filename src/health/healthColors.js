/**
 * Fargene på merket som viser tilstanden til en helsesjekk eller en
 * driftsmelding (`maintenance`).
 *
 * Uten JSX, så kontrasten kan måles med `node --test`. Fargene er de samme på
 * alle flatene: rødt på dyp rød og grønt på mint kan ikke få nok kontrast
 * uansett, så det er ringen rundt merket (`HealthBadge`) som skiller det fra
 * flaten, ikke fyllet.
 */
import { colors, semantic } from '@entur/tokens';

const WHITE = colors.brand.white;
const BLUE = colors.brand.blue;

const WARNING = { fill: semantic.fill.warning.deep, symbol: BLUE };
const CHECKING = { fill: colors.greys.grey40, symbol: WHITE };

/** `{ fill, symbol }` for merket. En ukjent tilstand blir grå, aldri grønn. */
export function healthColors(state) {
    switch (state) {
        case 'up':
            return { fill: semantic.fill.success.deep, symbol: WHITE };
        case 'down':
            return { fill: semantic.fill.negative.deep, symbol: WHITE };
        case 'unreachable':
        case 'unknown':
            return WARNING;
        case 'maintenance':
            return { fill: semantic.fill.information.deep, symbol: WHITE };
        default:
            return CHECKING;
    }
}
