import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STATUSPAGE_SUMMARY_URL, fetchSummary, parseSummary } from './statuspageSummary.js';

const body = (extra = {}) => ({
    components: [
        { id: 'offers', name: 'Offers API', status: 'operational', group: false, group_id: 'sales' },
        { id: 'sales', name: 'Sales', status: 'operational', group: true, group_id: null },
        { id: 'products', name: 'Products', status: 'major_outage', group: false, group_id: null },
    ],
    incidents: [],
    scheduled_maintenances: [],
    ...extra,
});

describe('parseSummary', () => {
    it('gir komponentene med gruppenavn, uten selve gruppene', () => {
        assert.deepEqual(parseSummary(body()), {
            components: [
                { id: 'offers', name: 'Offers API', status: 'operational', group: 'Sales' },
                { id: 'products', name: 'Products', status: 'major_outage', group: null },
            ],
            notices: [],
        });
    });

    it('leser hendelser og vedlikehold, og hopper over det som er ferdig', () => {
        const { notices } = parseSummary(body({
            incidents: [
                { id: 'i1', name: ' Feil ', status: 'investigating', impact: 'none', components: [{ id: 'offers' }, null] },
                { id: 'i2', name: 'Gammel', status: 'resolved', impact: 'major', components: [] },
                null,
            ],
            scheduled_maintenances: [{
                id: 'm1', name: 'Vedlikehold', status: 'scheduled', impact: 'maintenance',
                scheduled_for: '2026-12-15T01:00:00.000+01:00', scheduled_until: 'tull',
            }],
        }));
        assert.deepEqual(notices, [
            { id: 'i1', title: 'Feil', status: 'investigating', impact: 'none', maintenance: false, startsAt: null, endsAt: null, componentIds: ['offers'] },
            { id: 'm1', title: 'Vedlikehold', status: 'scheduled', impact: 'maintenance', maintenance: true, startsAt: new Date('2026-12-15T00:00:00Z'), endsAt: null, componentIds: [] },
        ]);
    });

    it('gir null for et svar den ikke forstår', () => {
        for (const value of [null, 'tull', [], {}, body({ incidents: undefined }), body({ components: {} }), body({ scheduled_maintenances: null })]) {
            assert.equal(parseSummary(value), null);
        }
    });
});

describe('fetchSummary', () => {
    const ok = (value) => async () => ({ ok: true, json: async () => value });

    it('henter uten informasjonskapsler og mellomlager', async () => {
        let call;
        const result = await fetchSummary({ fetchImpl: async (url, options) => {
            call = { url, options };
            return ok(body())();
        } });
        assert.equal(result.components.length, 2);
        assert.equal(call.url, STATUSPAGE_SUMMARY_URL);
        assert.equal(call.options.credentials, 'omit');
        assert.equal(call.options.cache, 'no-store');
        assert.equal(call.options.headers, undefined);
    });

    it('gir null ved nettverksfeil, feilkode, ugyldig JSON og ukjent form', async () => {
        const attempts = [
            async () => { throw new TypeError('Failed to fetch'); },
            async () => ({ ok: false, json: async () => body() }),
            async () => ({ ok: true, json: async () => { throw new SyntaxError('x'); } }),
            ok({}),
        ];
        for (const fetchImpl of attempts) {
            assert.equal(await fetchSummary({ fetchImpl }), null);
        }
    });

    it('gir opp når kroppen aldri kommer', async () => {
        const fetchImpl = async () => ({ ok: true, json: () => new Promise(() => {}) });
        assert.equal(await fetchSummary({ fetchImpl, timeoutMs: 5 }), null);
    });
});
