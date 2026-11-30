import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    ADVENT_DOOR_COUNT,
    ADVENT_DOOR_LAYOUT,
    ADVENT_TEXT_MAX_LENGTH,
    adventGrid,
    adventState,
    featuredDoor,
    normalizeDoors,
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
    it('gir alltid 24 tekster', () => {
        assert.equal(normalizeDoors(undefined).length, 24);
        assert.equal(normalizeDoors(['a']).length, 24);
        assert.equal(normalizeDoors(Array(30).fill('x')).length, 24);
    });

    it('leser teksten ut av quizens objektform, så en gammel skjerm ikke blir tom', () => {
        const doors = normalizeDoors([{ text: ' Hvilket år åpnet Bybanen? ', options: ['2006', '2010'] }, { options: [] }]);
        assert.equal(doors[0], 'Hvilket år åpnet Bybanen?');
        assert.equal(doors[1], '');
    });

    it('trimmer, kapper og tømmer det som ikke er tekst', () => {
        const doors = normalizeDoors(['  hei  ', 42, 'x'.repeat(ADVENT_TEXT_MAX_LENGTH + 10)]);
        assert.equal(doors[0], 'hei');
        assert.equal(doors[1], '');
        assert.equal(doors[2].length, ADVENT_TEXT_MAX_LENGTH);
        assert.equal(doors[3], '');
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
    it('går opp i 8 × 4 uten pynt på en liggende skjerm', () => {
        const grid = adventGrid(1800, 420);
        assert.equal(grid.cols * grid.rows, 32);
        assert.equal(grid.ornaments, 0);
    });

    it('bruker 6 × 6 med fire pyntruter på høykant', () => {
        const grid = adventGrid(1000, 1000);
        assert.deepEqual([grid.cols, grid.rows, grid.ornaments], [6, 6, 4]);
    });

    it('lar rutene være kvadratiske og innenfor plassen', () => {
        const grid = adventGrid(1800, 420);
        assert.ok(grid.cell * grid.rows + grid.gap * (grid.rows - 1) <= 420);
        assert.ok(grid.cell * grid.cols + grid.gap * (grid.cols - 1) <= 1800);
    });

    it('har den store luka innenfor rutenettet', () => {
        for (const [w, h] of [[1800, 420], [1000, 1000]]) {
            const grid = adventGrid(w, h);
            assert.ok(grid.featuredColumn + grid.span - 1 <= grid.cols);
            assert.ok(grid.featuredRow + grid.span - 1 <= grid.rows);
        }
    });

    it('gir aldri negative ruter når plassen er null', () => {
        assert.equal(adventGrid(0, 0).cell, 0);
    });
});
