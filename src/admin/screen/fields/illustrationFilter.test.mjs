import test from 'node:test';
import assert from 'node:assert/strict';

import { filterIllustrations } from './illustrationFilter.js';
import { CATEGORY_LABELS, ILLUSTRATIONS } from '../../../illustrations/illustrations.js';

const LABELS = { Animals: 'Dyr', Transport: 'Transport', Staff: 'Ansatte' };
const ITEMS = [
    { id: 'transport-bus', category: 'Transport', name: 'Bus' },
    { id: 'animals-dog', category: 'Animals', name: 'Dog' },
    { id: 'animals-beaver', category: 'Animals', name: 'Beaver' },
    { id: 'staff-driver', category: 'Staff', name: 'Bus driver' },
];

const ids = (groups) => groups.map((group) => [group.category, group.items.map((item) => item.id)]);

test('tomt søk gir alt, i rekkefølgen til kategorinavnene', () => {
    assert.deepEqual(ids(filterIllustrations('', ITEMS, LABELS)), [
        ['Animals', ['animals-dog', 'animals-beaver']],
        ['Transport', ['transport-bus']],
        ['Staff', ['staff-driver']],
    ]);
});

test('søket treffer navnet uten å skille store og små bokstaver', () => {
    assert.deepEqual(ids(filterIllustrations('BUS', ITEMS, LABELS)), [
        ['Transport', ['transport-bus']],
        ['Staff', ['staff-driver']],
    ]);
});

test('søket treffer det norske kategorinavnet', () => {
    assert.deepEqual(ids(filterIllustrations('dyr', ITEMS, LABELS)), [
        ['Animals', ['animals-dog', 'animals-beaver']],
    ]);
});

test('kategorier uten treff er ikke med, og ingen treff gir tom liste', () => {
    assert.deepEqual(ids(filterIllustrations('beav', ITEMS, LABELS)), [['Animals', ['animals-beaver']]]);
    assert.deepEqual(filterIllustrations('finnes ikke', ITEMS, LABELS), []);
});

test('mellomrom rundt søket teller ikke', () => {
    assert.deepEqual(ids(filterIllustrations('  dog ', ITEMS, LABELS)), [['Animals', ['animals-dog']]]);
});

test('hele katalogen: tomt søk gir alle illustrasjonene, gruppene har norsk navn', () => {
    const groups = filterIllustrations('');
    const count = groups.reduce((sum, group) => sum + group.items.length, 0);
    assert.equal(count, ILLUSTRATIONS.length);
    for (const group of groups) {
        assert.equal(group.label, CATEGORY_LABELS[group.category]);
    }
});
