import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_SEASONS, landscapeOf, normalizeSeasons, sceneAt, SCENES } from './season.js';

const at = (iso) => new Date(`${iso}T12:00:00Z`);

describe('sceneAt med standardperioder', () => {
    it('er jul i desember', () => {
        assert.equal(sceneAt(at('2026-12-15')), 'christmas');
    });

    it('er vinter i januar', () => {
        assert.equal(sceneAt(at('2026-01-15')), 'winter');
    });

    it('følger de øvrige årstidene', () => {
        assert.equal(sceneAt(at('2026-04-15')), 'spring');
        assert.equal(sceneAt(at('2026-07-15')), 'summer');
        assert.equal(sceneAt(at('2026-10-15')), 'autumn');
    });
});

describe('sceneAt med egne perioder', () => {
    it('lar jul gå over nyttår og vinne over vinteren', () => {
        const seasons = { ...DEFAULT_SEASONS, christmas: { from: '11-20', to: '01-06' } };
        assert.equal(sceneAt(at('2026-11-25'), seasons), 'christmas');
        assert.equal(sceneAt(at('2027-01-03'), seasons), 'christmas');
    });

    it('faller tilbake til meteorologisk årstid når ingen treffer', () => {
        const seasons = { ...DEFAULT_SEASONS, autumn: { from: '09-01', to: '10-31' } };
        assert.equal(sceneAt(at('2026-11-15'), seasons), 'autumn');
    });
});

describe('normalizeSeasons', () => {
    it('gir standardverdien til en ugyldig årstid', () => {
        const result = normalizeSeasons({ summer: { from: 'x', to: '08-31' } });
        assert.deepEqual(result.summer, DEFAULT_SEASONS.summer);
        assert.deepEqual(Object.keys(result), SCENES);
    });

    it('beholder gyldige perioder og gir kopier av standarden', () => {
        const result = normalizeSeasons({ winter: { from: '12-15', to: '02-28' } });
        assert.deepEqual(result.winter, { from: '12-15', to: '02-28' });
        assert.notEqual(result.spring, DEFAULT_SEASONS.spring);
        assert.deepEqual(normalizeSeasons(null), DEFAULT_SEASONS);
    });
});

describe('landscapeOf', () => {
    it('viser vinterlandskap for jul', () => {
        assert.equal(landscapeOf('christmas'), 'winter');
        assert.equal(landscapeOf('autumn'), 'autumn');
    });
});
