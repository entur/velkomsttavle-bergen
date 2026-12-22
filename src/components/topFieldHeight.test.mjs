import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { topFieldHeight } from './topFieldHeight.js';

describe('topFieldHeight', () => {
    it('er 42vh uten varsler og med ett', () => {
        assert.equal(topFieldHeight(0), '42vh');
        assert.equal(topFieldHeight(1), '42vh');
    });

    it('vokser med 6vh per varsel utover det første', () => {
        assert.equal(topFieldHeight(2), '48vh');
        assert.equal(topFieldHeight(3), '54vh');
    });

    it('stopper på 54vh, så midtfeltet beholder plassen sin', () => {
        assert.equal(topFieldHeight(4), '54vh');
        assert.equal(topFieldHeight(20), '54vh');
    });
});
