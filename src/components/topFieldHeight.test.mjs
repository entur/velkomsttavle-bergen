import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { topFieldHeight } from './topFieldHeight.js';

describe('topFieldHeight', () => {
    it('er 44vh uten varsler og med ett', () => {
        assert.equal(topFieldHeight(0), '44vh');
        assert.equal(topFieldHeight(1), '44vh');
    });

    it('vokser med 6vh per varsel utover det første', () => {
        assert.equal(topFieldHeight(2), '50vh');
        assert.equal(topFieldHeight(3), '56vh');
    });

    it('stopper på 56vh, så midtfeltet beholder plassen sin', () => {
        assert.equal(topFieldHeight(4), '56vh');
        assert.equal(topFieldHeight(20), '56vh');
    });
});
