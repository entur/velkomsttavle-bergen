import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isChristmasSeason } from './season.js';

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
