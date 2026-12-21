import test from 'node:test';
import assert from 'node:assert/strict';

import { OTHER_CATEGORY, filterIllustrations, groupHeadingId } from './illustrationFilter.js';
import { ILLUSTRATIONS, categoryLabel } from '../../../illustrations/illustrations.js';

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

// En kategori som er ny i designsystemet, skal ikke skjule illustrasjonene
// sine. De samles under «Annet», sist.
test('ukjente kategorier vises samlet under «Annet», sist', () => {
    const items = [
        ...ITEMS,
        { id: 'seasons-snow', category: 'Seasons', name: 'Snow' },
        { id: 'food-bun', category: 'Food', name: 'Bun' },
    ];
    const groups = filterIllustrations('', items, LABELS);
    assert.deepEqual(ids(groups), [
        ['Animals', ['animals-dog', 'animals-beaver']],
        ['Transport', ['transport-bus']],
        ['Staff', ['staff-driver']],
        [OTHER_CATEGORY, ['seasons-snow', 'food-bun']],
    ]);
    assert.equal(groups[3].label, 'Annet');
});

test('søket treffer illustrasjoner under «Annet», også på «annet»', () => {
    const items = [...ITEMS, { id: 'food-bun', category: 'Food', name: 'Bun' }];
    assert.deepEqual(ids(filterIllustrations('bun', items, LABELS)), [[OTHER_CATEGORY, ['food-bun']]]);
    assert.deepEqual(ids(filterIllustrations('annet', items, LABELS)), [[OTHER_CATEGORY, ['food-bun']]]);
});

test('hele katalogen: tomt søk gir alle illustrasjonene, gruppene har norsk navn', () => {
    const groups = filterIllustrations('');
    const count = groups.reduce((sum, group) => sum + group.items.length, 0);
    assert.equal(count, ILLUSTRATIONS.length);
    for (const group of groups) {
        const expected = group.category === OTHER_CATEGORY ? 'Annet' : categoryLabel(group.category);
        assert.equal(group.label, expected);
    }
});

// Id-en brukes i aria-labelledby, som er en liste med id-er skilt med
// mellomrom. «Front page» ville pekt på to id-er som ikke finnes.
test('overskrifts-id-en har ingen mellomrom', () => {
    assert.equal(groupHeadingId('Front page'), 'illustrasjoner-front-page');
    assert.equal(groupHeadingId('Animals'), 'illustrasjoner-animals');
    assert.equal(groupHeadingId(OTHER_CATEGORY), 'illustrasjoner-annet');
    for (const group of filterIllustrations('')) {
        assert.match(groupHeadingId(group.category), /^[a-z0-9-]+$/);
    }
});
