import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dayMonthFrom, monthDayFrom } from './dayMonth.js';
import { isMonthDay } from '../../boards/schedule.js';

describe('monthDayFrom', () => {
    it('gjør DD.MM om til MM-DD', () => {
        assert.equal(monthDayFrom('01.12'), '12-01');
        assert.equal(monthDayFrom('24.12'), '12-24');
    });

    it('tar imot dag og måned uten ledende null', () => {
        assert.equal(monthDayFrom('1.12'), '12-01');
        assert.equal(monthDayFrom('1.2'), '02-01');
    });

    it('tåler mellomrom rundt og et punktum til slutt', () => {
        assert.equal(monthDayFrom(' 1.12. '), '12-01');
    });

    it('29. februar er lov, siden perioden gjelder alle år', () => {
        assert.equal(monthDayFrom('29.02'), '02-29');
    });

    it('gir tom streng for et tomt felt', () => {
        assert.equal(monthDayFrom(''), '');
        assert.equal(monthDayFrom('   '), '');
    });

    // Det som ikke kan gjøres om, lagres som det står. Da viser valideringen
    // «Skriv datoen som DD.MM» i stedet for at det som ble skrevet forsvinner.
    it('lar det som ikke er en dato stå som skrevet', () => {
        for (const text of ['1', '1.', '1.1x', 'jul', '32.01', '31.04', '30.02', '01.13']) {
            assert.equal(monthDayFrom(text), text);
            assert.equal(isMonthDay(monthDayFrom(text)), false, text);
        }
    });
});

describe('dayMonthFrom', () => {
    it('gjør MM-DD om til DD.MM', () => {
        assert.equal(dayMonthFrom('12-01'), '01.12');
        assert.equal(dayMonthFrom('02-29'), '29.02');
    });

    it('viser tomt for en periode som ikke er satt', () => {
        assert.equal(dayMonthFrom(''), '');
        assert.equal(dayMonthFrom(undefined), '');
    });

    it('viser det som ble skrevet når det ikke er en dato', () => {
        assert.equal(dayMonthFrom('1.'), '1.');
        assert.equal(dayMonthFrom('32.01'), '32.01');
    });

    it('går rundt uten tap', () => {
        for (const value of ['01-01', '02-29', '06-15', '12-31']) {
            assert.equal(monthDayFrom(dayMonthFrom(value)), value);
        }
    });
});
