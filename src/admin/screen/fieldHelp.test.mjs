import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fieldHelp } from './fieldHelp.js';

const ALWAYS = { days: [], timeFrom: '', timeTo: '', periodFrom: '', periodTo: '' };
// Søndag 20. desember 2026 kl. 12 i Oslo.
const NOW = new Date('2026-12-20T11:00:00Z');

function element(id, schedule = ALWAYS) {
    return { id, type: 'text', schedule };
}

describe('fieldHelp', () => {
    it('teller elementene i karusellen og hvor mange som vises nå', () => {
        const weekdays = { ...ALWAYS, days: [1, 2, 3, 4, 5] };
        const elements = [element('a'), element('b'), element('c', weekdays), element('d')];
        assert.equal(fieldHelp('middle', elements, NOW), 'Karusell · 4 elementer, 3 vises nå');
    });

    it('sier element i entall', () => {
        assert.equal(fieldHelp('top', [element('a')], NOW), 'Karusell · 1 element, 1 vises nå');
    });

    it('bunnstripa er én stripe, ikke en karusell', () => {
        assert.equal(fieldHelp('bottom', [element('a')], NOW), 'Én stripe nederst');
        assert.equal(fieldHelp('bottom', [], NOW), 'Én stripe nederst');
    });
});
