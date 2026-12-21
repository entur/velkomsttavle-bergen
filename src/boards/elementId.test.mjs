import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { newElementId } from './elementId.js';
import { ELEMENT_ID_PATTERN } from './boardConfig.js';

describe('newElementId', () => {
    it('gir åtte tegn med små bokstaver og tall', () => {
        for (let i = 0; i < 200; i += 1) {
            assert.match(newElementId(), /^[a-z0-9]{8}$/);
        }
    });

    // Id-en må overleve normaliseringen, ellers får elementet en ny id ved
    // hver lagring, og admin mister hvilket kort som var åpent.
    it('passer mønsteret normaliseringen godtar', () => {
        assert.match(newElementId(), ELEMENT_ID_PATTERN);
    });

    it('gir ulike id-er', () => {
        const ids = new Set(Array.from({ length: 500 }, () => newElementId()));
        assert.equal(ids.size, 500);
    });
});
