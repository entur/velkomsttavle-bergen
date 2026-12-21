import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { currentIndex, initialCarouselState, progressOf, step } from './carouselState.js';

const TIMING = { tick: 100, duration: 300 };

function showing(id, order, elapsed = 100) {
    return { elapsed, id, order };
}

describe('initialCarouselState', () => {
    it('starter på den første sliden', () => {
        assert.deepEqual(initialCarouselState(['a', 'b']), { elapsed: 0, id: 'a', order: ['a', 'b'] });
    });

    it('har ingen slide når lista er tom', () => {
        assert.equal(initialCarouselState([]).id, null);
    });
});

describe('currentIndex', () => {
    it('finner sliden på id, også når den har flyttet seg', () => {
        assert.equal(currentIndex(showing('b', ['a', 'b', 'c']), ['c', 'a', 'b']), 2);
    });

    it('går til den som kom etter når sliden som vises faller bort', () => {
        assert.equal(currentIndex(showing('b', ['a', 'b', 'c']), ['a', 'c']), 1);
    });

    it('hopper ikke over en slide når to faller bort samtidig', () => {
        // Viser B i [A, B, C, D], og A og B forsvinner: neste er C, ikke D,
        // selv om D nå står på plassen B hadde.
        const ids = ['c', 'd'];
        assert.equal(ids[currentIndex(showing('b', ['a', 'b', 'c', 'd']), ids)], 'c');
    });

    it('går rundt til starten når den siste faller bort', () => {
        assert.equal(currentIndex(showing('c', ['a', 'b', 'c']), ['a', 'b']), 0);
    });

    it('hopper over slider som også er borte, og går rundt', () => {
        assert.equal(currentIndex(showing('c', ['a', 'b', 'c', 'd']), ['b', 'x']), 0);
        assert.equal(currentIndex(showing('c', ['a', 'b', 'c', 'd']), ['x', 'b']), 1);
    });

    it('tar den første når ingen av de gamle er igjen', () => {
        assert.equal(currentIndex(showing('b', ['a', 'b']), ['x', 'y']), 0);
    });
});

describe('step', () => {
    it('teller opp på samme slide', () => {
        assert.deepEqual(step(showing('a', ['a', 'b']), ['a', 'b'], TIMING), showing('a', ['a', 'b'], 200));
    });

    it('bytter til neste når tiden er ute', () => {
        assert.deepEqual(step(showing('a', ['a', 'b'], 200), ['a', 'b'], TIMING), showing('b', ['a', 'b'], 0));
    });

    it('nullstiller ikke når lista er ny, men id-ene de samme', () => {
        const order = ['a', 'b'];
        const next = step(showing('b', order, 100), ['a', 'b'], TIMING);
        assert.deepEqual(next, showing('b', ['a', 'b'], 200));
    });

    it('fortsetter nedtellinga når en annen slide faller bort', () => {
        assert.deepEqual(step(showing('b', ['a', 'b', 'c'], 100), ['b', 'c'], TIMING), showing('b', ['b', 'c'], 200));
    });

    it('gir neste slide en hel visning når sliden som vises faller bort', () => {
        assert.deepEqual(
            step(showing('b', ['a', 'b', 'c', 'd'], 200), ['c', 'd'], TIMING),
            showing('c', ['c', 'd'], 0),
        );
    });

    it('gir samme objekt tilbake for én slide, så ingenting tegnes om', () => {
        const state = showing('a', ['a'], 0);
        assert.equal(step(state, ['a'], TIMING), state);
        assert.equal(step(state, ['a'].slice(), TIMING), state);
    });

    it('står stille når lista er tom', () => {
        const state = showing('a', ['a', 'b']);
        assert.equal(step(state, [], TIMING), state);
    });

    it('tar den første sliden når lista går fra tom til ikke-tom', () => {
        assert.deepEqual(step(initialCarouselState([]), ['a', 'b'], TIMING), showing('a', ['a', 'b'], 0));
    });
});

describe('progressOf', () => {
    it('er andelen av visningen for sliden som står', () => {
        assert.equal(progressOf(showing('a', ['a', 'b'], 150), ['a', 'b'], 300), 0.5);
    });

    it('er null før steget har tatt igjen en slide som falt bort', () => {
        assert.equal(progressOf(showing('b', ['a', 'b'], 150), ['a'], 300), 0);
    });
});
