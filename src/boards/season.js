/**
 * Når tavla er julete, og hvilken årstid stemningsbildet i toppen viser.
 *
 * Juletemaet (julelys, julestjerne, snømann og julehilsen) slås på av
 * seg selv i desember, på alle tavler. Det var tidligere en bryter per tavle,
 * men en bryter må noen huske å slå av igjen — datoen gjør det av seg selv.
 *
 * Lokal tid, som resten av tavla: skjermen står i Norge.
 */
export function isChristmasSeason(date) {
    return date.getMonth() === 11;
}

/**
 * Meteorologiske årstider, tre hele måneder hver: vinter er desember til og
 * med februar. Julen er en del av vinteren, ikke en egen årstid.
 */
const SEASON_BY_MONTH = [
    'winter', 'winter',
    'spring', 'spring', 'spring',
    'summer', 'summer', 'summer',
    'autumn', 'autumn', 'autumn',
    'winter',
];

export function seasonAt(date) {
    return SEASON_BY_MONTH[date.getMonth()];
}
