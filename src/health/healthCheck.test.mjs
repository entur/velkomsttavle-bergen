import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HEALTH_TIMEOUT_MS, classifyHealth, fetchHealth } from './healthCheck.js';

const URL_ = 'https://api.example.org/actuator/health';
const UNREACHABLE = { state: 'unreachable', hasStatus: false, components: [] };

const cases = [
    [200, { status: 'UP' }, 'up', true, []],
    [200, null, 'up', false, []],
    [200, { status: { indicator: 'none' } }, 'up', false, []],
    [200, { status: 'DOWN' }, 'down', true, []],
    [503, { status: 'DOWN', components: { db: { status: 'DOWN' }, ping: { status: 'UP' } } }, 'down', true, ['db']],
    [503, null, 'down', false, []],
    [500, { status: 'OUT_OF_SERVICE' }, 'down', true, []],
    [200, { status: 'UNKNOWN' }, 'unknown', true, []],
    [502, null, 'unknown', false, []],
    [404, { status: 'UP' }, 'unknown', true, []],
];

for (const [httpStatus, body, state, hasStatus, components] of cases) {
    test(`classifyHealth: ${httpStatus} ${JSON.stringify(body)} gir ${state}`, () => {
        assert.deepEqual(classifyHealth({ httpStatus, body }), { state, hasStatus, components });
    });
}

test('classifyHealth: ødelagte components kaster ikke', () => {
    for (const components of [null, [{ status: 'DOWN' }], 'db', 7]) {
        assert.deepEqual(classifyHealth({ httpStatus: 503, body: { status: 'DOWN', components } }).components, []);
    }
    const body = {
        status: 'DOWN',
        components: { a: null, b: {}, c: 'DOWN', d: { status: 5 }, e: { status: 'OUT_OF_SERVICE' } },
    };
    assert.deepEqual(classifyHealth({ httpStatus: 503, body }).components, ['e']);
});

test('classifyHealth: components tas bare med når tjenesten er nede', () => {
    const body = { status: 'UP', components: { db: { status: 'DOWN' } } };
    assert.deepEqual(classifyHealth({ httpStatus: 200, body }).components, []);
});

/** Timere vi fyrer selv, så ingen test venter på ekte tid. */
function fakeTimers() {
    const pending = new Map();
    let nextId = 1;
    return {
        pending,
        setTimer: (fn, ms) => {
            pending.set(nextId, { fn, ms });
            return nextId++;
        },
        clearTimer: (id) => pending.delete(id),
        fire: () => {
            for (const [id, { fn }] of [...pending]) {
                pending.delete(id);
                fn();
            }
        },
    };
}

/** Lar alle ventende løfter kjøre ferdig. */
const flush = () => new Promise((resolve) => setImmediate(resolve));

const never = () => new Promise(() => {});
const respond = (status, text) => async () => ({ status, text: async () => text });

test('fetchHealth: avvist fetch gir unreachable', async () => {
    const timers = fakeTimers();
    const result = await fetchHealth(URL_, {
        fetchImpl: async () => {
            throw new TypeError('Failed to fetch');
        },
        ...timers,
    });
    assert.deepEqual(result, UNREACHABLE);
    assert.equal(timers.pending.size, 0);
});

test('fetchHealth: fetch som aldri svarer gir unreachable og avbrutt signal', async () => {
    const timers = fakeTimers();
    let signal;
    const promise = fetchHealth(URL_, {
        fetchImpl: (url, options) => {
            signal = options.signal;
            return never();
        },
        ...timers,
    });
    assert.deepEqual([...timers.pending.values()].map((t) => t.ms), [HEALTH_TIMEOUT_MS]);
    assert.equal(signal.aborted, false);
    timers.fire();
    assert.deepEqual(await promise, UNREACHABLE);
    assert.equal(signal.aborted, true);
});

test('fetchHealth: fetch som avvises etter timeout gir ingen ubehandlet feil', async () => {
    const timers = fakeTimers();
    let reject;
    const promise = fetchHealth(URL_, {
        fetchImpl: () => new Promise((_, r) => (reject = r)),
        timeoutMs: 5,
        ...timers,
    });
    timers.fire();
    assert.deepEqual(await promise, UNREACHABLE);
    reject(new Error('avbrutt'));
    // node:test feiler testen ved en ubehandlet avvisning
    await flush();
});

test('fetchHealth: text() som aldri svarer gir unreachable', async () => {
    const timers = fakeTimers();
    const promise = fetchHealth(URL_, {
        fetchImpl: async () => ({ status: 200, text: never }),
        ...timers,
    });
    await flush();
    timers.fire();
    assert.deepEqual(await promise, UNREACHABLE);
});

test('fetchHealth: HTML-svar gir up uten status', async () => {
    const result = await fetchHealth(URL_, { fetchImpl: respond(200, '<!doctype html>'), ...fakeTimers() });
    assert.deepEqual(result, { state: 'up', hasStatus: false, components: [] });
});

test('fetchHealth: kallet har ingen headere, og timeren ryddes', async () => {
    const timers = fakeTimers();
    const calls = [];
    const result = await fetchHealth(URL_, {
        fetchImpl: (url, options) => {
            calls.push([url, options]);
            return respond(200, '{"status":"UP"}')();
        },
        ...timers,
    });
    assert.deepEqual(result, { state: 'up', hasStatus: true, components: [] });
    const [[url, { signal, ...options }]] = calls;
    assert.equal(url, URL_);
    assert.deepEqual(options, { cache: 'no-store', credentials: 'omit' });
    assert.ok(signal instanceof AbortSignal);
    assert.equal(timers.pending.size, 0);
});

for (const status of [200, 503]) {
    test(`fetchHealth: ${status} der text() avvises gir unreachable`, async () => {
        const timers = fakeTimers();
        const result = await fetchHealth(URL_, {
            fetchImpl: async () => ({
                status,
                text: async () => {
                    throw new TypeError('network error');
                },
            }),
            ...timers,
        });
        assert.deepEqual(result, UNREACHABLE);
        assert.equal(timers.pending.size, 0);
    });
}
