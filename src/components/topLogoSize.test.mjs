import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import * as topLogoSize from './topLogoSize.js';

const { LOGO_AREA, LOGO_HEIGHT, logoSrc } = topLogoSize;

describe('topLogoSize', () => {
    it('har ett logoområde og én størrelse, uten valg', () => {
        assert.equal(LOGO_AREA, '11.5vh');
        assert.equal(LOGO_HEIGHT, '78%');
        // Et valg mellom to områder fikk logoen til å hoppe når toppen gikk fra
        // ett velkomstbilde til en karusell.
        assert.deepEqual(Object.keys(topLogoSize).sort(), ['LOGO_AREA', 'LOGO_HEIGHT', 'logoSrc']);
    });

    it('velger logo etter flaten', () => {
        assert.equal(logoSrc('dark'), '/logo.svg');
        assert.equal(logoSrc('light'), '/logo-on-light.svg');
    });

    // Boksen rundt logoen er lik på alle flater. Ordmerket er det bare hvis
    // de to filene har samme tegning.
    it('har samme tegning i begge logofilene', () => {
        const shape = (mode) => {
            const svg = readFileSync(new URL(`../../public${logoSrc(mode)}`, import.meta.url), 'utf8');
            return [svg.match(/viewBox="[^"]*"/)[0], ...svg.match(/ d="[^"]*"/g)];
        };
        assert.deepEqual(shape('light'), shape('dark'));
    });
});
