import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    MONTH_DAY_PATTERN,
    describeSchedule,
    isActiveAt,
    isMonthDay,
    normalizeSchedule,
    osloClock,
    periodContains,
} from './schedule.js';

describe('normalizeSchedule', () => {
    it('gir null for tomt, ugyldig og alt-tomt', () => {
        assert.equal(normalizeSchedule(undefined), null);
        assert.equal(normalizeSchedule({ days: [] }), null);
        assert.equal(normalizeSchedule({ time: { from: '14:00', to: '12:00' } }), null);
    });
    it('rydder dager', () => {
        assert.deepEqual(normalizeSchedule({ days: [4, 3, 3, 9, 'x'] }), { days: [3, 4] });
    });
    it('dropper ugyldig periode, beholder gyldig tid', () => {
        assert.deepEqual(
            normalizeSchedule({ period: { from: '13-01', to: '02-28' }, time: { from: '12:00', to: '14:00' } }),
            { time: { from: '12:00', to: '14:00' } });
    });
    it('beholder gyldig periode, også 29. februar', () => {
        assert.deepEqual(
            normalizeSchedule({ period: { from: '12-01', to: '02-29' } }),
            { period: { from: '12-01', to: '02-29' } });
    });
    it('dropper periode med umulig dato', () => {
        assert.equal(normalizeSchedule({ period: { from: '02-30', to: '03-01' } }), null);
    });
    it('avviser tid med fra lik til', () => {
        assert.equal(normalizeSchedule({ time: { from: '12:00', to: '12:00' } }), null);
    });
    it('gir null for ting som ikke er objekter', () => {
        assert.equal(normalizeSchedule('x'), null);
        assert.equal(normalizeSchedule(null), null);
        assert.equal(normalizeSchedule(5), null);
    });
});

describe('isMonthDay', () => {
    it('godtar gyldige og avviser ugyldige', () => {
        assert.equal(isMonthDay('02-29'), true);
        assert.equal(isMonthDay('13-01'), false);
        assert.equal(isMonthDay('00-10'), false);
        assert.equal(isMonthDay(1201), false);
        assert.equal(isMonthDay('02-30'), false);
        assert.equal(isMonthDay('02-31'), false);
        assert.equal(isMonthDay('04-31'), false);
        assert.equal(isMonthDay('06-31'), false);
        assert.equal(isMonthDay('09-31'), false);
        assert.equal(isMonthDay('11-31'), false);
        assert.equal(isMonthDay('12-31'), true);
        assert.equal(MONTH_DAY_PATTERN.test('12-31'), true);
    });
});

describe('osloClock', () => {
    it('gir norsk måned, dag, ukedag og minutter', () => {
        assert.deepEqual(osloClock(new Date('2026-12-23T11:30:00Z')), { month: 12, day: 23, weekday: 3, minutes: 12 * 60 + 30 });
    });
    it('søndag er 7', () => {
        assert.equal(osloClock(new Date('2026-12-27T11:00:00Z')).weekday, 7);
    });
    it('rundt midnatt i Oslo blir timen 0, ikke 24', () => {
        const clock = osloClock(new Date('2026-12-23T23:30:00Z'));
        assert.equal(clock.day, 24);
        assert.equal(clock.minutes, 30);
    });
});

describe('periodContains', () => {
    it('er inklusiv i begge ender', () => {
        const p = { from: '06-01', to: '08-31' };
        assert.equal(periodContains(p, { month: 6, day: 1 }), true);
        assert.equal(periodContains(p, { month: 8, day: 31 }), true);
        assert.equal(periodContains(p, { month: 9, day: 1 }), false);
    });
});

describe('isActiveAt', () => {
    const ons1230 = new Date('2026-12-23T11:30:00Z'); // onsdag 12:30 i Oslo
    const fokus = { days: [3, 4], time: { from: '12:00', to: '14:00' } };
    it('onsdag 12:30 er aktiv', () => assert.equal(isActiveAt(fokus, ons1230), true));
    it('14:00 er ikke aktiv', () => assert.equal(isActiveAt(fokus, new Date('2026-12-23T13:00:00Z')), false));
    it('12:00 er aktiv', () => assert.equal(isActiveAt(fokus, new Date('2026-12-23T11:00:00Z')), true));
    it('fredag er ikke aktiv', () => assert.equal(isActiveAt(fokus, new Date('2026-12-25T11:30:00Z')), false));
    it('sommertid: 29. mars 2026 12:30 Oslo er aktiv', () =>
        assert.equal(isActiveAt({ time: { from: '12:00', to: '14:00' } }, new Date('2026-03-29T10:30:00Z')), true));
    const vinter = { period: { from: '12-01', to: '02-29' } };
    it('periode over nyttår', () => {
        assert.equal(isActiveAt(vinter, new Date('2027-01-15T12:00:00Z')), true);
        assert.equal(isActiveAt(vinter, new Date('2027-02-28T12:00:00Z')), true);
        assert.equal(isActiveAt(vinter, new Date('2027-03-01T12:00:00Z')), false);
        assert.equal(isActiveAt(vinter, new Date('2026-11-30T12:00:00Z')), false);
    });
    it('null er alltid aktiv', () => assert.equal(isActiveAt(null, ons1230), true));
});

describe('describeSchedule', () => {
    it('Alltid', () => assert.equal(describeSchedule(null), 'Alltid'));
    it('dager og tid', () => assert.equal(describeSchedule({ days: [3, 4], time: { from: '12:00', to: '14:00' } }), 'Ons, tor 12:00–14:00'));
    it('sammenhengende dager', () => assert.equal(describeSchedule({ days: [1, 2, 3, 4, 5] }), 'Man–fre'));
    it('periode', () => assert.equal(describeSchedule({ period: { from: '12-01', to: '02-28' } }), '1. des–28. feb'));
    it('alle tre delene i rekkefølge', () =>
        assert.equal(
            describeSchedule({ period: { from: '06-01', to: '08-31' }, days: [1, 2, 4, 6, 7], time: { from: '08:00', to: '10:00' } }),
            '1. jun–31. aug · Man, tir, tor, lør, søn 08:00–10:00'));
    it('to dager på rad listes, ikke sammenfattes', () =>
        assert.equal(describeSchedule({ days: [6, 7] }), 'Lør, søn'));
});
