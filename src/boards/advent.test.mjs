import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    ADVENT_DOOR_COUNT,
    ADVENT_DOOR_LAYOUT,
    ADVENT_OPTION_MAX_LENGTH,
    ADVENT_TEXT_MAX_LENGTH,
    adventDate,
    adventGrid,
    adventState,
    adventWindow,
    featuredDoor,
    isDoorLocked,
    isQuizDoor,
    normalizeAdventYear,
    normalizeDoors,
    osloDateParts,
    yesterdayDoor,
} from './advent.js';

/** Lokal tid, som skjermen: måned er 1-basert her for lesbarhetens skyld. */
function day(year, month, date, hour = 12) {
    return new Date(year, month - 1, date, hour);
}

describe('adventState', () => {
    it('har alle luker lukket i november', () => {
        assert.deepEqual(adventState(day(2026, 11, 30, 23)), { phase: 'before', today: null, openedUpTo: 0 });
    });

    it('åpner luke 1 rett over midnatt 1. desember', () => {
        assert.deepEqual(adventState(day(2026, 12, 1, 0)), { phase: 'during', today: 1, openedUpTo: 1 });
    });

    it('har dagens luke og alle før åpne midt i desember', () => {
        assert.deepEqual(adventState(day(2026, 12, 13)), { phase: 'during', today: 13, openedUpTo: 13 });
    });

    it('har luke 24 som dagens på julaften', () => {
        assert.deepEqual(adventState(day(2026, 12, 24)), { phase: 'during', today: 24, openedUpTo: 24 });
    });

    it('har alt åpent i romjula og januar', () => {
        assert.deepEqual(adventState(day(2026, 12, 25)), { phase: 'after', today: null, openedUpTo: 24 });
        assert.deepEqual(adventState(day(2027, 1, 10)), { phase: 'after', today: null, openedUpTo: 24 });
    });

    it('er tilbake til lukket i februar', () => {
        assert.equal(adventState(day(2027, 2, 1)).phase, 'before');
    });
});

describe('ADVENT_DOOR_LAYOUT', () => {
    it('har hver luke fra 1 til 24 nøyaktig én gang', () => {
        const sorted = [...ADVENT_DOOR_LAYOUT].sort((a, b) => a - b);
        assert.deepEqual(sorted, Array.from({ length: ADVENT_DOOR_COUNT }, (_, i) => i + 1));
    });
});

describe('normalizeDoors', () => {
    it('gir alltid 24 luker', () => {
        assert.equal(normalizeDoors(undefined).length, 24);
        assert.equal(normalizeDoors(['a']).length, 24);
        assert.equal(normalizeDoors(Array(30).fill('x')).length, 24);
    });

    it('leser teksten ut av quizens objektform, så en gammel skjerm ikke blir tom', () => {
        const doors = normalizeDoors([{ text: ' Hvilket år åpnet Bybanen? ', options: ['2006', '2010'] }, { options: [] }]);
        assert.equal(doors[0].text, 'Hvilket år åpnet Bybanen?');
        assert.equal(doors[1].text, '');
    });

    it('gjør gamle strenger om til tekstluker', () => {
        assert.deepEqual(normalizeDoors(['Gløgg'])[0], { text: 'Gløgg', options: [] });
    });

    it('beholder 2–4 alternativer, trimmet og kappet', () => {
        const [door] = normalizeDoors([{ text: 'Q', options: [' 2006 ', '2010', '', 'x'.repeat(50), 'e', 'f'] }]);
        assert.deepEqual(door.options, ['2006', '2010', 'x'.repeat(ADVENT_OPTION_MAX_LENGTH), 'e']);
    });

    it('gjør en luke med bare ett alternativ til tekstluke', () => {
        const [door] = normalizeDoors([{ text: 'Q', options: ['a', ''] }]);
        assert.deepEqual(door.options, []);
        assert.equal(isQuizDoor(door), false);
    });

    it('kjenner igjen en quizluke', () => {
        assert.equal(isQuizDoor({ text: 'Q', options: ['a', 'b'] }), true);
    });

    it('trimmer, kapper og tømmer det som ikke er tekst', () => {
        const doors = normalizeDoors(['  hei  ', 42, 'x'.repeat(ADVENT_TEXT_MAX_LENGTH + 10)]);
        assert.equal(doors[0].text, 'hei');
        assert.equal(doors[1].text, '');
        assert.equal(doors[2].text.length, ADVENT_TEXT_MAX_LENGTH);
        assert.equal(doors[3].text, '');
    });
});

describe('featuredDoor', () => {
    it('er dagens luke i desember, luke 1 før og luke 24 etter', () => {
        assert.equal(featuredDoor(adventState(day(2026, 12, 9))), 9);
        assert.equal(featuredDoor(adventState(day(2026, 11, 20))), 1);
        assert.equal(featuredDoor(adventState(day(2026, 12, 27))), 24);
    });
});

describe('adventGrid', () => {
    const shapes = [[1856, 430], [1016, 720], [1016, 1500], [600, 600]];

    it('går alltid opp: 23 små luker, den store luka og pynten fyller rutenettet', () => {
        for (const [w, h] of shapes) {
            const grid = adventGrid(w, h);
            assert.equal(grid.cols * grid.rows, 23 + grid.span * grid.span + grid.ornaments, `${w}×${h}`);
            assert.ok(grid.ornaments >= 0);
        }
    });

    it('gjør den store luka 4 × 4, med plass til QR-koden', () => {
        assert.equal(adventGrid(1856, 430).span, 4);
    });

    it('velger 10 × 4 på en bred, lav karusell', () => {
        const grid = adventGrid(1856, 430);
        assert.deepEqual([grid.cols, grid.rows], [10, 4]);
    });

    it('velger 8 × 5 på høykant, der den gir størst luke', () => {
        const grid = adventGrid(1016, 720);
        assert.deepEqual([grid.cols, grid.rows], [8, 5]);
    });

    it('lar rutene være kvadratiske og innenfor plassen', () => {
        for (const [w, h] of shapes) {
            const grid = adventGrid(w, h);
            assert.ok(grid.cell * grid.rows + grid.gap * (grid.rows - 1) <= h, `${w}×${h}`);
            assert.ok(grid.cell * grid.cols + grid.gap * (grid.cols - 1) <= w, `${w}×${h}`);
        }
    });

    it('har den store luka innenfor rutenettet', () => {
        for (const [w, h] of shapes) {
            const grid = adventGrid(w, h);
            assert.ok(grid.featuredColumn >= 1 && grid.featuredColumn + grid.span - 1 <= grid.cols);
            assert.ok(grid.featuredRow >= 1 && grid.featuredRow + grid.span - 1 <= grid.rows);
        }
    });

    it('gir aldri negative ruter når plassen er null', () => {
        assert.equal(adventGrid(0, 0).cell, 0);
    });
});

describe('dato og vindu per luke', () => {
    it('regner vinduet fra midnatt til midnatt norsk tid', () => {
        const { opensAt, closesAt } = adventWindow(2026, 14);
        assert.equal(opensAt.toISOString(), '2026-12-13T23:00:00.000Z');
        assert.equal(closesAt.toISOString(), '2026-12-14T23:00:00.000Z');
    });

    it('lar luke 24 stenge ved midnatt til 1. juledag', () => {
        assert.equal(adventWindow(2026, 24).closesAt.toISOString(), '2026-12-24T23:00:00.000Z');
    });

    it('lager datoen med to sifre', () => {
        assert.equal(adventDate(2026, 3), '2026-12-03');
    });

    it('leser datoen i norsk tid, ikke UTC', () => {
        assert.deepEqual(osloDateParts(new Date('2026-12-13T23:30:00Z')), { year: 2026, month: 12, day: 14 });
    });

    it('leser datoen riktig om sommeren også', () => {
        assert.deepEqual(osloDateParts(new Date('2026-06-30T22:30:00Z')), { year: 2026, month: 7, day: 1 });
    });

    it('godtar bare rimelige årstall', () => {
        assert.equal(normalizeAdventYear(2026), 2026);
        assert.equal(normalizeAdventYear('2026'), null);
        assert.equal(normalizeAdventYear(1899), null);
        assert.equal(normalizeAdventYear(2026.5), null);
    });
});

describe('isDoorLocked', () => {
    it('låser alternativene i det luka åpner', () => {
        assert.equal(isDoorLocked(2026, 14, new Date('2026-12-13T23:00:00Z')), true);
        assert.equal(isDoorLocked(2026, 14, new Date('2026-12-13T22:59:59.999Z')), false);
    });
});

describe('yesterdayDoor', () => {
    it('er gårsdagens luke fra 2. desember til 1. juledag', () => {
        assert.equal(yesterdayDoor(day(2026, 12, 2)), 1);
        assert.equal(yesterdayDoor(day(2026, 12, 14)), 13);
        assert.equal(yesterdayDoor(day(2026, 12, 25)), 24);
    });

    it('finnes ikke 1. desember, i romjula eller utenfor desember', () => {
        assert.equal(yesterdayDoor(day(2026, 12, 1)), null);
        assert.equal(yesterdayDoor(day(2026, 12, 26)), null);
        assert.equal(yesterdayDoor(day(2026, 11, 30)), null);
    });
});
