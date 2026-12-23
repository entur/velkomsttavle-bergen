import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LOOKER_MAX_AGE_MS, shouldReload } from './lookerReload.js';

describe('shouldReload', () => {
    const old = LOOKER_MAX_AGE_MS;

    it('lar en fersk ramme være i fred', () => {
        for (const active of [true, false]) {
            for (const alone of [true, false]) {
                assert.equal(shouldReload({ ageMs: old - 1, active, alone }), false);
            }
        }
    });

    it('laster en gammel ramme når den er skjult', () => {
        assert.equal(shouldReload({ ageMs: old, active: false, alone: false }), true);
    });

    it('venter med en gammel ramme som vises', () => {
        assert.equal(shouldReload({ ageMs: old * 10, active: true, alone: false }), false);
    });

    it('laster den likevel når den er alene, for da blir den aldri skjult', () => {
        assert.equal(shouldReload({ ageMs: old, active: true, alone: true }), true);
    });
});
