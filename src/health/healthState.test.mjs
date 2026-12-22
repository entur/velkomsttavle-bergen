import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHECKING, nextHealthState } from './healthState.js';

const at = (minute) => new Date(Date.UTC(2026, 11, 22, 12, minute));
const up = { state: 'up', hasStatus: true, components: [] };
const down = (...components) => ({ state: 'down', hasStatus: true, components });
const unreachable = { state: 'unreachable', hasStatus: false, components: [] };
const unknown = { state: 'unknown', hasStatus: false, components: [] };

/** Kjører svarene etter tur, ett i minuttet fra minutt 0. */
const run = (...results) => results.reduce((state, result, i) => nextHealthState(state, result, at(i)), CHECKING);

test('CHECKING er tom', () => {
    assert.deepEqual(CHECKING, { state: 'checking', since: null, checkedAt: null, components: [], run: null });
});

test('ett godt svar gir up', () => {
    assert.deepEqual(run(up), { state: 'up', since: null, checkedAt: at(0), components: [], run: null });
});

test('én feil vises ikke, men tidspunktet for sjekken oppdateres', () => {
    const state = run(up, down('db'));
    assert.equal(state.state, 'up');
    assert.equal(state.since, null);
    assert.deepEqual(state.components, []);
    assert.deepEqual(state.checkedAt, at(1));
});

test('to feil på rad gir down, siden den første', () => {
    const state = run(up, down('db'), down('redis'));
    assert.equal(state.state, 'down');
    assert.deepEqual(state.since, at(1));
    assert.deepEqual(state.checkedAt, at(2));
    assert.deepEqual(state.components, ['redis']);
});

test('ulike feil teller sammen, siden den første av dem', () => {
    const state = run(up, down(), unreachable);
    assert.equal(state.state, 'unreachable');
    assert.deepEqual(state.since, at(1));
});

test('en tjeneste som veksler mellom to slags feil, beholder tidspunktet', () => {
    const state = run(down(), unreachable, down());
    assert.equal(state.state, 'down');
    assert.deepEqual(state.since, at(0));
});

test('et godt svar mellom feilene gir en ny feilperiode', () => {
    const state = run(down(), down(), up, unreachable, down());
    assert.equal(state.state, 'down');
    assert.deepEqual(state.since, at(3));
});

test('fra CHECKING må det to feil til', () => {
    const first = run(unreachable);
    assert.equal(first.state, 'checking');
    assert.equal(first.since, null);
    assert.deepEqual(first.checkedAt, at(0));
    const second = run(unreachable, unreachable);
    assert.equal(second.state, 'unreachable');
    assert.deepEqual(second.since, at(0));
});

test('unknown regnes som feil', () => {
    assert.equal(run(up, unknown).state, 'up');
    assert.equal(run(up, unknown, unknown).state, 'unknown');
});

test('ett godt svar gir up igjen', () => {
    const state = run(down('db'), down('db'), up);
    assert.equal(state.state, 'up');
    assert.equal(state.run, null);
    assert.deepEqual(state.components, []);
});

test('since står gjennom hele feilperioden, components oppdateres', () => {
    const state = run(down('db'), down('db'), down('db', 'redis'));
    assert.deepEqual(state.since, at(0));
    assert.deepEqual(state.components, ['db', 'redis']);
});

test('et bekreftet utfall bytter slag med en gang', () => {
    const state = run(down('db'), down('db'), unreachable);
    assert.equal(state.state, 'unreachable');
    assert.deepEqual(state.since, at(0));
    assert.deepEqual(state.components, []);
});

test('verken forrige tilstand eller svaret endres', () => {
    const previous = run(down('db'), down('db'));
    const copy = structuredClone(previous);
    const result = down('redis');
    const next = nextHealthState(previous, result, at(5));
    next.components.push('x');
    assert.deepEqual(previous, copy);
    assert.deepEqual(result.components, ['redis']);
});
