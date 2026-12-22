import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startHealthPolling } from './healthPolling.js';

const A = 'https://a.example.org/health';
const B = 'https://b.example.org/health';
const up = { state: 'up', hasStatus: true, components: [] };
const unreachable = { state: 'unreachable', hasStatus: false, components: [] };
const flush = () => new Promise((resolve) => setImmediate(resolve));

/** Starter pollingen med timere vi fyrer selv, og samler det den gjør. */
function start({ urls = [A], fetchHealth = async () => up, ...options } = {}) {
    const timers = new Map();
    const cleared = [];
    const calls = [];
    const data = [];
    let nextId = 0;
    const stop = startHealthPolling({
        urls,
        onData: (states) => data.push(states),
        fetchHealth: (...args) => {
            calls.push(args);
            return fetchHealth(...args);
        },
        now: () => new Date(Date.UTC(2026, 11, 22, 12, data.length)),
        setTimer: (fn, ms) => {
            timers.set(++nextId, { fn, ms });
            return nextId;
        },
        clearTimer: (id) => {
            cleared.push(id);
            timers.delete(id);
        },
        ...options,
    });
    const fire = async () => {
        for (const [id, { fn }] of [...timers]) {
            timers.delete(id);
            fn();
        }
        await flush();
    };
    return { stop, timers, cleared, calls, data, fire };
}

test('henter med en gang, og så etter 60 sekunder', async () => {
    const polling = start();
    assert.deepEqual(polling.calls, [[A]]);
    await flush();
    assert.equal(polling.data.length, 1);
    assert.equal(polling.data[0][A].state, 'up');
    assert.deepEqual([...polling.timers.values()].map((t) => t.ms), [60000]);
    await polling.fire();
    assert.equal(polling.calls.length, 2);
    assert.equal(polling.data.length, 2);
});

test('to like adresser gir ett kall', async () => {
    const urls = [A, B, A];
    const polling = start({ urls });
    await flush();
    assert.deepEqual(polling.calls, [[A], [B]]);
    assert.deepEqual(Object.keys(polling.data[0]), [A, B]);
    assert.deepEqual(urls, [A, B, A]);
});

test('neste runde planlegges først når alle har svart', async () => {
    let release;
    const polling = start({
        urls: [A, B],
        fetchHealth: (url) => (url === B ? new Promise((r) => (release = r)) : Promise.resolve(up)),
    });
    await flush();
    assert.equal(polling.timers.size, 0);
    assert.equal(polling.data.length, 0);
    release(up);
    await flush();
    assert.equal(polling.timers.size, 1);
});

test('en sjekk som feiler, tar ikke med seg de andre', async () => {
    const polling = start({
        urls: [A, B],
        fetchHealth: async (url) => {
            if (url === A) throw new Error('uventet');
            return up;
        },
    });
    await flush();
    assert.equal(polling.data[0][A].state, 'checking');
    assert.equal(polling.data[0][B].state, 'up');
    await polling.fire();
    assert.equal(polling.data[1][A].state, 'unreachable');
    assert.equal(polling.data[1][B].state, 'up');
});

test('feil to ganger og så godt svar gir unreachable og så up', async () => {
    let result = unreachable;
    const polling = start({ urls: [A, B], fetchHealth: async () => result });
    await flush();
    await polling.fire();
    result = up;
    await polling.fire();
    for (const url of [A, B]) {
        assert.deepEqual(polling.data.map((states) => states[url].state), ['checking', 'unreachable', 'up']);
    }
});

test('stop() avbryter den planlagte runden', async () => {
    const polling = start();
    await flush();
    polling.stop();
    assert.deepEqual(polling.cleared, [1]);
    assert.equal(polling.timers.size, 0);
});

test('etter stop() gir et kall underveis verken data eller ny runde', async () => {
    let release;
    const polling = start({ fetchHealth: () => new Promise((r) => (release = r)) });
    polling.stop();
    release(up);
    await flush();
    assert.equal(polling.data.length, 0);
    assert.equal(polling.timers.size, 0);
});
