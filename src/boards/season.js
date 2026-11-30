/**
 * Når tavla er julete.
 *
 * Juletemaet (snø bak hilsenen og nisselue på illustrasjonen) slås på av seg
 * selv i desember, på alle tavler. Det var tidligere en bryter per tavle, men
 * en bryter må noen huske å slå av igjen — datoen gjør det av seg selv.
 *
 * Lokal tid, som resten av tavla: skjermen står i Norge.
 */
export function isChristmasSeason(date) {
    return date.getMonth() === 11;
}
