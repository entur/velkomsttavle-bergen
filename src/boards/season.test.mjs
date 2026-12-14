import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isChristmasSeason, seasonAt } from './season.js';

describe('isChristmasSeason', () => {
    it('er jul hele desember', () => {
        assert.equal(isChristmasSeason(new Date(2026, 11, 1, 0, 0)), true);
        assert.equal(isChristmasSeason(new Date(2026, 11, 31, 23, 59)), true);
    });

    it('er ikke jul i november eller januar', () => {
        assert.equal(isChristmasSeason(new Date(2026, 10, 30, 23, 59)), false);
        assert.equal(isChristmasSeason(new Date(2027, 0, 1, 0, 0)), false);
    });
});

describe('seasonAt', () => {
    it('er vinter fra desember til og med februar', () => {
        assert.equal(seasonAt(new Date(2026, 11, 1)), 'winter');
        assert.equal(seasonAt(new Date(2027, 0, 15)), 'winter');
        assert.equal(seasonAt(new Date(2027, 1, 28, 23, 59)), 'winter');
    });

    it('er vår fra mars til og med mai', () => {
        assert.equal(seasonAt(new Date(2027, 2, 1)), 'spring');
        assert.equal(seasonAt(new Date(2027, 4, 31, 23, 59)), 'spring');
    });

    it('er sommer fra juni til og med august', () => {
        assert.equal(seasonAt(new Date(2027, 5, 1)), 'summer');
        assert.equal(seasonAt(new Date(2027, 7, 31, 23, 59)), 'summer');
    });

    it('er høst fra september til og med november', () => {
        assert.equal(seasonAt(new Date(2027, 8, 1)), 'autumn');
        assert.equal(seasonAt(new Date(2027, 10, 30, 23, 59)), 'autumn');
    });
});
