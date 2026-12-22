import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthView } from './healthView.js';

// 22. desember kl. 14:02 norsk tid
const NOW = new Date('2026-12-22T13:02:00Z');
const SINCE = new Date('2026-12-22T12:47:00Z');

const check = (id, name = id) => ({ id, name, url: `https://${id}.example.org/health` });
const CHECKS = [check('a', 'A-API'), check('b', 'B-API'), check('c', 'C-API')];
const state = (kind, extra = {}) => ({
    state: kind,
    since: kind === 'up' || kind === 'checking' ? null : SINCE,
    checkedAt: NOW,
    components: [],
    run: null,
    ...extra,
});
/** Tilstander i samme rekkefølge som sjekkene; `null` betyr at den mangler. */
const statesFor = (checks, kinds) =>
    Object.fromEntries(checks.flatMap((c, i) => (kinds[i] ? [[c.url, state(kinds[i])]] : [])));
const view = (kinds, checks = CHECKS) => healthView({ checks, states: statesFor(checks, kinds), now: NOW });

const table = [
    [['up', 'up', 'up'], 'Alt i orden'],
    [['up', 'down', 'up'], '1 av 3 tjenester er nede'],
    [['unreachable', 'down', 'up'], '1 av 3 tjenester er nede'],
    [['up', 'up', 'unreachable'], 'Får ikke svar fra 1 av 3 tjenester'],
    [['unreachable', 'unreachable', 'unreachable'], 'Får ikke svar fra noen av tjenestene'],
    [['up', 'unknown', 'up'], '1 av 3 tjenester har ukjent status'],
    [['up', 'checking', 'up'], 'Sjekker …'],
    [['up', null, 'up'], 'Sjekker …'],
    [['down', 'down', 'down'], '3 av 3 tjenester er nede'],
    [['unknown', 'unknown', 'unknown'], '3 av 3 tjenester har ukjent status'],
    [['checking', 'unknown', 'up'], '1 av 3 tjenester har ukjent status'],
    [['unknown', 'unreachable', 'up'], 'Får ikke svar fra 1 av 3 tjenester'],
];

for (const [kinds, headline] of table) {
    test(`overskrift for ${kinds.join(', ')}`, () => {
        assert.equal(view(kinds).headline, headline);
    });
}

test('med bare én sjekk brukes navnet', () => {
    const one = [check('p', 'products-API')];
    assert.equal(view(['down'], one).headline, 'products-API er nede');
    assert.equal(view(['unreachable'], one).headline, 'Får ikke svar fra products-API');
    assert.equal(view(['unknown'], one).headline, 'products-API har ukjent status');
    assert.equal(view(['up'], one).headline, 'Alt i orden');
    assert.equal(view([null], one).headline, 'Sjekker …');
});

test('uten states sjekkes alt', () => {
    for (const states of [null, undefined]) {
        const result = healthView({ checks: CHECKS, states, now: NOW });
        assert.equal(result.headline, 'Sjekker …');
        assert.equal(result.checkedText, null);
        assert.deepEqual(result.rows.map((row) => row.state), ['checking', 'checking', 'checking']);
    }
});

test('verste først, ellers som i checks, uten å endre checks', () => {
    const checks = ['1', '2', '3', '4', '5', '6'].map((id) => check(id));
    const before = structuredClone(checks);
    const rows = view(['up', 'checking', 'unknown', 'unreachable', 'down', 'down'], checks).rows;
    assert.deepEqual(rows.map((row) => row.id), ['5', '6', '4', '3', '2', '1']);
    assert.deepEqual(checks, before);
});

test('en rad har id, navn, tilstand, tekst og komponenttekst', () => {
    assert.deepEqual(view(['up'], [check('p', 'products-API')]).rows, [
        { id: 'p', name: 'products-API', state: 'up', text: 'Oppe', componentsText: '' },
    ]);
});

test('radtekstene', () => {
    const texts = (kind) => view([kind], [check('p')]).rows[0].text;
    assert.equal(texts('up'), 'Oppe');
    assert.equal(texts('down'), 'Nede siden kl. 13:47');
    assert.equal(texts('unreachable'), 'Får ikke svar siden kl. 13:47');
    assert.equal(texts('unknown'), 'Ukjent siden kl. 13:47');
    assert.equal(texts('checking'), 'Sjekker …');
});

test('datoen tas med når det var en annen dag i norsk tid', () => {
    const text = (since) => {
        const one = [check('p')];
        const states = { [one[0].url]: state('down', { since: new Date(since) }) };
        return healthView({ checks: one, states, now: NOW }).rows[0].text;
    };
    assert.equal(text('2026-12-21T12:47:00Z'), 'Nede siden 21.12. kl. 13:47');
    // 23:30 UTC den 21. er allerede den 22. i Norge
    assert.equal(text('2026-12-21T23:30:00Z'), 'Nede siden kl. 00:30');
    assert.equal(text('2026-12-05T08:05:00Z'), 'Nede siden 05.12. kl. 09:05');
    assert.equal(text('2025-12-22T12:47:00Z'), 'Nede siden 22.12. kl. 13:47');
});

test('komponentteksten nevner høyst tre navn', () => {
    const text = (names) => {
        const one = [check('p')];
        const states = { [one[0].url]: state('down', { components: names }) };
        return healthView({ checks: one, states, now: NOW }).rows[0].componentsText;
    };
    assert.equal(text([]), '');
    assert.equal(text(['db']), 'db');
    assert.equal(text(['db', 'redis', 'kafka']), 'db, redis, kafka');
    const five = ['db', 'redis', 'kafka', 'mail', 'disk'];
    assert.equal(text(five), 'db, redis, kafka og 2 til');
    assert.equal(five.length, 5);
});

test('checkedText bruker den nyeste sjekken', () => {
    const states = {
        [CHECKS[0].url]: state('up', { checkedAt: new Date('2026-12-22T13:00:00Z') }),
        [CHECKS[1].url]: state('up', { checkedAt: NOW }),
        [CHECKS[2].url]: state('checking', { checkedAt: null }),
    };
    assert.equal(healthView({ checks: CHECKS, states, now: NOW }).checkedText, 'Sjekket kl. 14:02');
});
