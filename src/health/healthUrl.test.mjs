import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HEALTH_URL_MAX_LENGTH, isHealthUrl } from './healthUrl.js';

describe('isHealthUrl', () => {
    it('godtar en https-adresse', () => {
        assert.equal(isHealthUrl('https://api.entur.io/products/actuator/health'), true);
    });

    it('godtar en adresse på akkurat maks lengde', () => {
        const url = 'https://entur.io/'.padEnd(HEALTH_URL_MAX_LENGTH, 'a');
        assert.equal(isHealthUrl(url), true);
        assert.equal(isHealthUrl(`${url}a`), false);
    });

    it('avviser alt annet', () => {
        assert.equal(HEALTH_URL_MAX_LENGTH, 300);
        for (const value of [
            'http://api.entur.io/health',
            'api.entur.io/health',
            // Uten skråstrekene leser fetch dette som en sti på kioskens eget domene.
            'https:api.entur.io/health',
            'https://ola:hemmelig@entur.io/health',
            'https://ola@entur.io/health',
            'https://',
            'javascript:alert(1)',
            '',
            null,
            undefined,
            42,
        ]) {
            assert.equal(isHealthUrl(value), false, String(value));
        }
    });
});
