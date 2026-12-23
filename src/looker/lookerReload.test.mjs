import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LOOKER_MAX_AGE_MS, isOnline, shouldReload } from './lookerReload.js';

describe('shouldReload', () => {
    const old = LOOKER_MAX_AGE_MS;

    it('lar en fersk ramme være i fred', () => {
        for (const justHidden of [true, false]) {
            for (const alone of [true, false]) {
                assert.equal(shouldReload({ ageMs: old - 1, justHidden, alone }), false);
            }
        }
    });

    it('laster en gammel ramme i det den skjules', () => {
        assert.equal(shouldReload({ ageMs: old, justHidden: true, alone: false }), true);
    });

    it('venter ellers, også når den er skjult: den kan være på vei fram', () => {
        assert.equal(shouldReload({ ageMs: old * 10, justHidden: false, alone: false }), false);
    });

    it('laster den når den er alene, for da blir den aldri skjult', () => {
        assert.equal(shouldReload({ ageMs: old, justHidden: false, alone: true }), true);
    });
});

describe('isOnline', () => {
    it('sier ja bare når vårt eget domene svarer', async () => {
        let call;
        assert.equal(await isOnline({ fetchImpl: async (...args) => { call = args; return { ok: true }; } }), true);
        assert.deepEqual(call, ['/', { method: 'HEAD', cache: 'no-store' }]);
        assert.equal(await isOnline({ fetchImpl: async () => ({ ok: false }) }), false);
        assert.equal(await isOnline({ fetchImpl: async () => { throw new TypeError('Failed to fetch'); } }), false);
    });
});
