import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { componentChoices, toggleComponent } from './componentChoices.js';

const OFFERS = { id: 'offers', name: 'Offers API' };
const ORDER = { id: 'order', name: 'Order API' };
const SMS = { id: 'sms', name: 'SMS' };
const NOD = { id: 'nod', name: 'NOD' };
const available = [
    { ...ORDER, status: 'operational', group: 'Sales' },
    { ...NOD, status: 'operational', group: null },
    { ...OFFERS, status: 'operational', group: 'Sales' },
    { ...SMS, status: 'operational', group: 'Messaging' },
];

describe('componentChoices', () => {
    it('grupperer og sorterer, med dem uten gruppe til slutt', () => {
        assert.deepEqual(componentChoices(available, [OFFERS]), [
            { label: 'Messaging', components: [SMS] },
            { label: 'Sales', components: [OFFERS, ORDER] },
            { label: 'Andre', components: [NOD] },
        ]);
    });

    it('viser valgte som ikke finnes lenger, så de kan velges bort', () => {
        const gone = { id: 'borte', name: 'Borte' };
        assert.deepEqual(componentChoices(available, [gone, OFFERS]).slice(-1), [
            { label: 'Finnes ikke lenger på status.entur.org', components: [gone] },
        ]);
    });

    it('viser bare de valgte uten svar', () => {
        assert.deepEqual(componentChoices(null, [OFFERS]), [{ label: 'Valgte tjenester', components: [OFFERS] }]);
        assert.deepEqual(componentChoices(null, []), []);
    });
});

describe('toggleComponent', () => {
    it('legger til uten duplikater, og fjerner', () => {
        assert.deepEqual(toggleComponent([OFFERS], { ...ORDER, group: 'Sales' }, true), [OFFERS, ORDER]);
        assert.deepEqual(toggleComponent([OFFERS], OFFERS, true), [OFFERS]);
        assert.deepEqual(toggleComponent([OFFERS, ORDER], OFFERS, false), [ORDER]);
    });
});
