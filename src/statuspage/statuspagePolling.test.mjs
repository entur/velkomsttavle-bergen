import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STATUSPAGE_REFRESH_MS, STATUSPAGE_STALE_MS, startStatuspagePolling } from './statuspagePolling.js';

/** Kjører runder for hånd. `answers` er svarene i rekkefølge; en funksjon kan kaste. */
function setup(answers) {
    const timers = [];
    const seen = [];
    let time = 0;
    const stop = startStatuspagePolling({
        onData: (data) => seen.push(data),
        fetchSummary: async () => {
            const answer = answers.shift();
            return typeof answer === 'function' ? answer() : answer;
        },
        elapsed: () => time,
        setTimer: (run, ms) => timers.push({ run, ms }),
        clearTimer: () => timers.splice(0),
    });
    const settle = () => new Promise((resolve) => { setImmediate(resolve); });
    return {
        seen,
        timers,
        stop,
        settle,
        async next(ms) {
            time += ms;
            timers.shift().run();
            await settle();
        },
    };
}

describe('startStatuspagePolling', () => {
    const A = { name: 'a' };
    const B = { name: 'b' };

    it('henter med en gang og så hvert minutt', async () => {
        const poll = setup([A, B]);
        await poll.settle();
        assert.deepEqual(poll.seen, [{ summary: A, contact: true }]);
        assert.equal(poll.timers[0].ms, STATUSPAGE_REFRESH_MS);
        await poll.next(STATUSPAGE_REFRESH_MS);
        assert.deepEqual(poll.seen[1], { summary: B, contact: true });
    });

    it('beholder siste svar ved feil, mister kontakten etter ti minutter og får den igjen', async () => {
        const poll = setup([A, null, () => { throw new Error('nede'); }, B]);
        await poll.settle();
        await poll.next(STATUSPAGE_STALE_MS - 1);
        assert.deepEqual(poll.seen[1], { summary: A, contact: true });
        await poll.next(1);
        assert.deepEqual(poll.seen[2], { summary: A, contact: false });
        await poll.next(STATUSPAGE_REFRESH_MS);
        assert.deepEqual(poll.seen[3], { summary: B, contact: true });
    });

    it('mister kontakten også når det aldri kom noe svar', async () => {
        const poll = setup([null, null]);
        await poll.settle();
        assert.deepEqual(poll.seen[0], { summary: null, contact: true });
        await poll.next(STATUSPAGE_STALE_MS);
        assert.deepEqual(poll.seen[1], { summary: null, contact: false });
    });

    it('stopper, også mens et svar er underveis', async () => {
        const poll = setup([A]);
        poll.stop();
        await poll.settle();
        assert.deepEqual(poll.seen, []);
        assert.equal(poll.timers.length, 0);
    });
});
