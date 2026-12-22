import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthTestMessage } from './healthTestMessage.js';

const result = (state, extra = {}) => ({ state, hasStatus: true, components: [], ...extra });

const table = [
    ['oppe med status', result('up'), 'success', 'Oppe'],
    ['oppe uten status', result('up', { hasStatus: false }), 'warning',
        'Svarer, men svaret mangler status. Sjekk at adressen er helsesjekken.'],
    ['nede med komponent', result('down', { components: ['db'] }), 'negative', 'Nede: db'],
    ['nede med flere komponenter', result('down', { components: ['db', 'redis'] }), 'negative', 'Nede: db, redis'],
    ['nede uten komponenter', result('down'), 'negative', 'Nede'],
    ['ukjent', result('unknown'), 'warning', 'Svarer, men med ukjent status'],
    ['ukjent uten status', result('unknown', { hasStatus: false }), 'warning', 'Svarer, men med ukjent status'],
    ['får ikke svar', result('unreachable', { hasStatus: false }), 'negative',
        'Svarer ikke til nettlesere (CORS eller nett)'],
];

for (const [name, input, variant, text] of table) {
    test(`testen i admin: ${name}`, () => {
        assert.deepEqual(healthTestMessage(input), { variant, text });
    });
}
