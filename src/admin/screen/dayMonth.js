/**
 * Datoene i en periode står som `MM-DD` i draften og i dokumentet, men admin
 * viser dem og tar dem imot som `DD.MM`, slik vi skriver datoer på norsk.
 *
 * Egen fil uten JSX, så den kan testes med `node --test`.
 */
import { isMonthDay } from '../../boards/schedule.js';

const DAY_MONTH_PATTERN = /^(\d{1,2})\.(\d{1,2})\.?$/;

/**
 * Det som er skrevet i feltet → verdien i draften.
 *
 * Bare punktum godtas som skilletegn, og dagen står først. Det som ikke kan
 * gjøres om til en dato som finnes, lagres som det står. Da viser valideringen
 * «Skriv datoen som DD.MM» ved feltet, i stedet for at det som ble skrevet
 * forsvinner.
 */
export function monthDayFrom(text) {
    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (trimmed === '') {
        return '';
    }
    const match = DAY_MONTH_PATTERN.exec(trimmed);
    if (!match) {
        return text;
    }
    const value = `${pad(match[2])}-${pad(match[1])}`;
    return isMonthDay(value) ? value : text;
}

/** Verdien i draften → det feltet viser. Noe som ikke er en dato, vises som det står. */
export function dayMonthFrom(value) {
    if (typeof value !== 'string') {
        return '';
    }
    return isMonthDay(value) ? `${value.slice(3, 5)}.${value.slice(0, 2)}` : value;
}

function pad(digits) {
    return digits.length === 1 ? `0${digits}` : digits;
}
