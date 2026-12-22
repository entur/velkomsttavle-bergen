import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { logoArea, logoSrc } from './topLogoSize.js';

describe('topLogoSize', () => {
    it('gir samme logoområde som velkomstbildet', () => {
        assert.equal(logoArea(false), '36vh');
        assert.equal(logoArea(true), '9.2vh');
    });

    it('velger logo etter flaten', () => {
        assert.equal(logoSrc('dark'), '/logo.svg');
        assert.equal(logoSrc('light'), '/logo-on-light.svg');
    });
});
