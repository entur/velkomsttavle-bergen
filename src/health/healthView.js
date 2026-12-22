/**
 * Teksten i driftsstatusen: én overskrift og én rad per sjekk.
 *
 * Holdt utenfor React, så ordlyden kan testes med `node --test`.
 */
import { osloDateParts } from '../boards/advent.js';
import { osloClock } from '../boards/schedule.js';
import { CHECKING } from './healthState.js';

/** Verste først: det som krever noe av leseren skal stå øverst. */
const SEVERITY = ['down', 'unreachable', 'unknown', 'checking', 'up'];

const TONES = { down: 'down', unreachable: 'warning', unknown: 'warning', checking: 'checking', up: 'up' };

const SINCE_TEXTS = { down: 'Nede siden', unreachable: 'Får ikke svar siden', unknown: 'Ukjent siden' };

const COMPONENTS_SHOWN = 3;

const pad = (number) => String(number).padStart(2, '0');

function clockText(date) {
    const { minutes } = osloClock(date);
    return `kl. ${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Klokkeslett alene ville lurt leseren når feilen har stått siden en annen dag. */
function sinceText(since, now) {
    const then = osloDateParts(since);
    const today = osloDateParts(now);
    const sameDay = then.year === today.year && then.month === today.month && then.day === today.day;
    const date = sameDay ? '' : `${pad(then.day)}.${pad(then.month)}. `;
    return `${date}${clockText(since)}`;
}

function rowText({ state, since }, now) {
    if (state === 'up') return 'Oppe';
    if (state === 'checking') return 'Sjekker …';
    return `${SINCE_TEXTS[state]} ${sinceText(since, now)}`;
}

/** Lange lister sprenger raden, og de første navnene sier nok. */
function shownComponents(components) {
    const rest = components.length - COMPONENTS_SHOWN;
    const shown = components.slice(0, COMPONENTS_SHOWN);
    return rest > 0 ? [...shown, `og ${rest} til`] : shown;
}

function headlineFor(worst, rows) {
    if (worst === 'up') return 'Alt i orden';
    if (worst === 'checking') return 'Sjekker …';
    // Med bare én tjeneste sier navnet mer enn «1 av 1»
    if (rows.length === 1) {
        const [{ name }] = rows;
        if (worst === 'down') return `${name} er nede`;
        if (worst === 'unreachable') return `Får ikke svar fra ${name}`;
        return `${name} har ukjent status`;
    }
    const count = rows.filter((row) => row.state === worst).length;
    const share = `${count} av ${rows.length} tjenester`;
    if (worst === 'down') return `${share} er nede`;
    if (worst === 'unknown') return `${share} har ukjent status`;
    // Svarer ingen, er det like gjerne skjermens eget nett som er borte
    return count === rows.length ? 'Får ikke svar fra noen av tjenestene' : `Får ikke svar fra ${share}`;
}

export function healthView({ checks, states, now }) {
    const current = checks.map((check) => ({ check, state: states?.[check.url] ?? CHECKING }));
    // `sort` er stabil, så like tilstander blir stående i rekkefølgen fra admin
    const rows = current
        .map(({ check, state }) => ({
            id: check.id,
            name: check.name,
            state: state.state,
            text: rowText(state, now),
            components: shownComponents(state.components),
        }))
        .sort((a, b) => SEVERITY.indexOf(a.state) - SEVERITY.indexOf(b.state));
    const worst = rows[0]?.state ?? 'up';
    const checked = current.map(({ state }) => state.checkedAt).filter(Boolean);
    return {
        tone: TONES[worst],
        headline: headlineFor(worst, rows),
        checkedText: checked.length ? `Sjekket ${clockText(new Date(Math.max(...checked)))}` : null,
        rows,
    };
}
