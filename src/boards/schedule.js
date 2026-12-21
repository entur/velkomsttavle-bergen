/**
 * Visningstider: periode, ukedager og klokkeslett for et element i karusellen.
 *
 * Uten Firebase-importer og uten JSX, slik at det kan testes med `node --test`.
 *
 * Alt regnes i norsk tid. Skjermene står i Bergen, og «12:00» i admin skal bety
 * klokka tolv på kontoret uansett hva klokka på selve skjermen er satt til.
 * Hver del er valgfri; en del som mangler begrenser ingenting.
 */

import { isTimeOfDay } from './openingHours.js';

export const MONTH_DAY_PATTERN = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;

// Februar har 29, siden perioden gjelder alle år. Mønsteret alene slipper gjennom 02-30 og 04-31.
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Om verdien er en dato uten år på formen MM-DD. 02-29 er lov (perioden gjelder alle år). */
export function isMonthDay(value) {
    if (typeof value !== 'string' || !MONTH_DAY_PATTERN.test(value)) {
        return false;
    }
    return Number(value.slice(3, 5)) <= DAYS_IN_MONTH[Number(value.slice(0, 2)) - 1];
}

// Felles formatter, så vi slipper å bygge en ny hvert sekund når skjermen sjekker tidene.
const OSLO_PARTS = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Oslo',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});

/**
 * Måned, dag, ukedag (1=man … 7=søn) og minutter siden midnatt, i norsk tid.
 *
 * Tallene hentes fra Intl i stedet for å legge til en fast forskyvning, ellers
 * ville vi bomme med en time halve året.
 */
export function osloClock(date) {
    const parts = {};
    OSLO_PARTS.formatToParts(date).forEach((part) => {
        parts[part.type] = part.value;
    });
    const month = Number(parts.month);
    const day = Number(parts.day);
    // Ukedagen regnes fra dato-tallene i stedet for å slå opp navnet Intl gir,
    // så en annen ICU-versjon ikke kan gi `undefined` uten at noen merker det.
    const weekday = new Date(Date.UTC(Number(parts.year), month - 1, day)).getUTCDay() || 7;
    return {
        month,
        day,
        weekday,
        // Noen eldre motorer skriver «24» rett etter midnatt selv med h23.
        minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute),
    };
}

function monthDayKey(value) {
    return Number(value.slice(0, 2)) * 100 + Number(value.slice(3, 5));
}

/**
 * Om dagen ligger i perioden, inklusiv i begge ender.
 *
 * Er `from` etter `to` går perioden over nyttår (12-01 til 02-28), og da gjelder
 * alt fra `from` og ut året, pluss alt til og med `to`.
 */
export function periodContains(period, { month, day }) {
    const from = monthDayKey(period.from);
    const to = monthDayKey(period.to);
    const today = month * 100 + day;
    if (from <= to) {
        return today >= from && today <= to;
    }
    return today >= from || today <= to;
}

function normalizePeriod(value) {
    if (!value || !isMonthDay(value.from) || !isMonthDay(value.to)) {
        return null;
    }
    return { from: value.from, to: value.to };
}

function normalizeDays(value) {
    if (!Array.isArray(value)) {
        return null;
    }
    const days = [];
    value.forEach((day) => {
        if (Number.isInteger(day) && day >= 1 && day <= 7 && days.indexOf(day) === -1) {
            days.push(day);
        }
    });
    days.sort((a, b) => a - b);
    return days.length > 0 ? days : null;
}

/**
 * Klokkeslett må ha `from` før `to`. Over midnatt er ikke lov, og en tid som
 * ikke kan tolkes blir droppet i stedet for å gjøre elementet usynlig.
 * Sammenlikningen er tekstsammenlikning, som er riktig for HH:MM med ledende null.
 */
function normalizeTime(value) {
    if (!value || !isTimeOfDay(value.from) || !isTimeOfDay(value.to) || value.from >= value.to) {
        return null;
    }
    return { from: value.from, to: value.to };
}

/**
 * Rydder en visningstid fra dokumentet. Ugyldige deler droppes hver for seg,
 * og `null` betyr «ingen begrensning» — da vises elementet alltid.
 */
export function normalizeSchedule(value) {
    if (!value || typeof value !== 'object') {
        return null;
    }
    const schedule = {};
    const period = normalizePeriod(value.period);
    const days = normalizeDays(value.days);
    const time = normalizeTime(value.time);
    if (period) {
        schedule.period = period;
    }
    if (days) {
        schedule.days = days;
    }
    if (time) {
        schedule.time = time;
    }
    return period || days || time ? schedule : null;
}

function toMinutes(timeOfDay) {
    return Number(timeOfDay.slice(0, 2)) * 60 + Number(timeOfDay.slice(3, 5));
}

/** Om elementet skal vises på dette tidspunktet. Ingen visningstid betyr alltid. */
export function isActiveAt(schedule, date) {
    if (!schedule) {
        return true;
    }
    const clock = osloClock(date);
    if (schedule.period && !periodContains(schedule.period, clock)) {
        return false;
    }
    if (schedule.days && schedule.days.indexOf(clock.weekday) === -1) {
        return false;
    }
    if (schedule.time) {
        // Fra og med `from`, til men ikke med `to`.
        return clock.minutes >= toMinutes(schedule.time.from) && clock.minutes < toMinutes(schedule.time.to);
    }
    return true;
}

const WEEKDAY_NAMES = ['man', 'tir', 'ons', 'tor', 'fre', 'lør', 'søn'];
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];

function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function describeMonthDay(value) {
    return `${Number(value.slice(3, 5))}. ${MONTH_NAMES[Number(value.slice(0, 2)) - 1]}`;
}

/**
 * Sammenhengende løp på tre dager eller mer blir «man–fre». To på rad listes
 * heller opp, for «lør–søn» leses som en lengre strekning enn den er.
 */
function describeDays(days) {
    const labels = [];
    let start = 0;
    while (start < days.length) {
        let end = start;
        while (end + 1 < days.length && days[end + 1] === days[end] + 1) {
            end += 1;
        }
        if (end - start >= 2) {
            labels.push(`${WEEKDAY_NAMES[days[start] - 1]}–${WEEKDAY_NAMES[days[end] - 1]}`);
        } else {
            for (let i = start; i <= end; i += 1) {
                labels.push(WEEKDAY_NAMES[days[i] - 1]);
            }
        }
        start = end + 1;
    }
    return capitalize(labels.join(', '));
}

/**
 * Kort tekst til admin. Perioden skilles fra resten med « · », mens dager og
 * klokkeslett står sammen med mellomrom («Ons, tor 12:00–14:00») fordi de leses
 * som én enhet: når på døgnet, på hvilke dager.
 */
export function describeSchedule(schedule) {
    if (!schedule) {
        return 'Alltid';
    }
    const parts = [];
    if (schedule.period) {
        parts.push(`${describeMonthDay(schedule.period.from)}–${describeMonthDay(schedule.period.to)}`);
    }
    const dayAndTime = [];
    if (schedule.days) {
        dayAndTime.push(describeDays(schedule.days));
    }
    if (schedule.time) {
        dayAndTime.push(`${schedule.time.from}–${schedule.time.to}`);
    }
    if (dayAndTime.length > 0) {
        parts.push(dayAndTime.join(' '));
    }
    return parts.length > 0 ? parts.join(' · ') : 'Alltid';
}
