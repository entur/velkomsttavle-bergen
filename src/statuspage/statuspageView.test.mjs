import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { statuspageView } from './statuspageView.js';

// Onsdag 23. desember 2026 kl. 12:00 i Oslo.
const NOW = new Date('2026-12-23T11:00:00Z');
const OFFERS = { id: 'offers', name: 'Offers API' };
const ORDER = { id: 'order', name: 'Order API' };
const SMS = { id: 'sms', name: 'SMS' };

const live = (component, status = 'operational') => ({ ...component, status, group: null });
const incident = (id, extra = {}) => ({
    id, title: `Hendelse ${id}`, status: 'investigating', impact: 'major', maintenance: false,
    startsAt: null, endsAt: null, componentIds: ['offers'], ...extra,
});
const maintenance = (id, from, to, extra = {}) => incident(id, {
    title: `Vedlikehold ${id}`, status: 'scheduled', impact: 'maintenance', maintenance: true,
    startsAt: from && new Date(from), endsAt: to && new Date(to), ...extra,
});

function viewOf({ notices = [], components = [live(OFFERS), live(ORDER), live(SMS)], selected = [OFFERS], contact = true, now = NOW } = {}) {
    return statuspageView({ data: { summary: { components, notices }, contact }, components: selected, now });
}
const ids = (view) => view.messages.map((message) => message.id);

describe('statuspageView uten meldinger', () => {
    it('sier at den sjekker før første svar', () => {
        for (const data of [null, { summary: null, contact: true }]) {
            assert.equal(statuspageView({ data, components: [OFFERS], now: NOW }).state, 'checking');
        }
    });

    it('sier fra når det ikke er kontakt, også om det finnes et gammelt svar', () => {
        const view = viewOf({ contact: false, notices: [incident('a')] });
        assert.deepEqual(view, { state: 'noContact', text: 'Får ikke kontakt med status.entur.org', messages: [] });
        assert.equal(statuspageView({ data: { summary: null, contact: false }, components: [OFFERS], now: NOW }).state, 'noContact');
    });

    it('nevner inntil tre tjenester med navn, og teller resten', () => {
        const text = (selected, components) => viewOf({ selected, components }).text;
        assert.equal(text([OFFERS]), 'Ingen driftsmeldinger for Offers API');
        assert.equal(text([OFFERS, ORDER, SMS]), 'Ingen driftsmeldinger for Offers API, Order API og SMS');
        const four = [OFFERS, ORDER, SMS, { id: 'nod', name: 'NOD' }];
        assert.equal(text(four, four.map((c) => live(c))), 'Ingen driftsmeldinger for de 4 valgte tjenestene');
    });

    it('sier fra når ingen av tjenestene finnes lenger, og ser bort fra dem som mangler ellers', () => {
        const gone = { id: 'borte', name: 'Borte' };
        assert.equal(viewOf({ selected: [gone] }).state, 'missing');
        assert.equal(viewOf({ selected: [gone, OFFERS] }).text, 'Ingen driftsmeldinger for Offers API');
    });
});

describe('statuspageView med meldinger', () => {
    it('tar bare med det som gjelder de valgte tjenestene', () => {
        const view = viewOf({ notices: [
            incident('a'), incident('b', { componentIds: ['sms'] }), incident('c', { componentIds: [] }),
        ] });
        assert.equal(view.state, 'messages');
        assert.deepEqual(ids(view), ['a']);
    });

    it('viser status og de valgte tjenestene hendelsen gjelder', () => {
        const [message] = viewOf({
            selected: [OFFERS, ORDER],
            notices: [incident('a', { status: 'identified', componentIds: ['offers', 'order', 'sms'] })],
        }).messages;
        assert.deepEqual(message, {
            id: 'a', severity: 'down', title: 'Hendelse a', detail: 'Årsaken er funnet · Offers API og Order API',
        });
    });

    it('setter det verste først', () => {
        const view = viewOf({ notices: [
            maintenance('senere', '2026-12-24T01:00:00Z', '2026-12-24T02:00:00Z'),
            maintenance('snart', '2026-12-23T22:00:00Z', '2026-12-23T23:00:00Z'),
            maintenance('pågår', '2026-12-23T10:00:00Z', '2026-12-23T12:00:00Z', { status: 'in_progress' }),
            incident('ingen', { impact: 'none' }),
            incident('liten', { impact: 'minor' }),
            incident('stor', { impact: 'major' }),
            incident('kritisk', { impact: 'critical' }),
        ] });
        assert.deepEqual(ids(view), ['kritisk', 'stor', 'liten', 'ingen', 'pågår', 'snart', 'senere']);
        assert.deepEqual(
            view.messages.map((message) => message.severity),
            ['down', 'down', 'warning', 'warning', 'maintenance', 'maintenance', 'maintenance'],
        );
    });

    it('viser en hendelse med ukjent status og alvor', () => {
        const [message] = viewOf({ notices: [incident('a', { status: 'nytt', impact: 'nytt' })] }).messages;
        assert.equal(message.severity, 'warning');
        assert.match(message.detail, /^Pågår · /);
    });

    it('viser planlagt vedlikehold fra et døgn før, i norsk tid', () => {
        const detail = (from, to) => viewOf({ notices: [maintenance('m', from, to)] }).messages.map((m) => m.detail)[0];
        assert.equal(detail('2026-12-23T22:00:00Z', '2026-12-23T22:30:00Z'), 'Planlagt vedlikehold i dag kl. 23:00 til kl. 23:30 · Offers API');
        assert.equal(detail('2026-12-24T00:00:00Z', '2026-12-24T01:00:00Z'), 'Planlagt vedlikehold i morgen kl. 01:00 til kl. 02:00 · Offers API');
        assert.equal(detail('2026-12-23T22:00:00Z', '2026-12-24T00:00:00Z'), 'Planlagt vedlikehold i dag kl. 23:00 til 24. desember kl. 01:00 · Offers API');
        assert.equal(detail('2026-12-24T11:00:00Z', null), 'Planlagt vedlikehold i morgen kl. 12:00 · Offers API');
        assert.equal(detail('2026-12-24T11:00:01Z', null), undefined);
    });

    it('sier ikke «i morgen» om et vindu som har begynt uten å være satt i gang', () => {
        const [message] = viewOf({
            now: new Date('2026-12-23T00:00:00Z'),
            notices: [maintenance('natt', '2026-12-22T22:00:00Z', '2026-12-23T03:00:00Z')],
        }).messages;
        assert.equal(message.detail, 'Planlagt vedlikehold til kl. 04:00 · Offers API');
    });

    it('dropper planlagt vedlikehold som er over eller mangler tidspunkt', () => {
        const view = viewOf({ notices: [
            maintenance('over', '2026-12-23T08:00:00Z', '2026-12-23T11:00:00Z'),
            maintenance('uten', null, null),
        ] });
        assert.equal(view.state, 'clear');
    });

    it('sier når pågående vedlikehold slutter, men ikke et tidspunkt som er passert', () => {
        const detail = (to) => viewOf({
            notices: [maintenance('m', '2026-12-23T08:00:00Z', to, { status: 'in_progress' })],
        }).messages[0].detail;
        assert.equal(detail('2026-12-23T13:00:00Z'), 'Vedlikehold pågår til kl. 14:00 · Offers API');
        assert.equal(detail('2026-12-23T10:00:00Z'), 'Vedlikehold pågår · Offers API');
    });
});

describe('statuspageView når en tjeneste er nede uten melding', () => {
    it('viser tjenesten, aldri «ingen driftsmeldinger»', () => {
        const message = (status) => viewOf({ components: [live(OFFERS, status)] }).messages[0];
        assert.deepEqual(message('major_outage'), { id: 'offers', severity: 'down', title: 'Offers API', detail: 'Tjenesten er nede' });
        assert.equal(message('partial_outage').severity, 'down');
        assert.equal(message('degraded_performance').severity, 'warning');
        assert.equal(message('under_maintenance').severity, 'maintenance');
        for (const status of ['noe nytt', null, 'toString']) {
            assert.equal(message(status).detail, 'Tjenesten er ikke i normal drift');
        }
    });

    it('gjentar den ikke når en melding forklarer det', () => {
        const components = [live(OFFERS, 'major_outage')];
        assert.deepEqual(ids(viewOf({ components, notices: [incident('a')] })), ['a']);
    });

    it('lar tjenesten avgjøre alvoret når den er verre enn meldingen', () => {
        const components = [live(OFFERS, 'major_outage'), live(ORDER)];
        const view = viewOf({ components, selected: [OFFERS, ORDER], notices: [
            incident('order', { impact: 'minor', componentIds: ['order'] }),
            incident('offers', { impact: 'none' }),
        ] });
        assert.deepEqual(view.messages.map((m) => [m.id, m.severity]), [['offers', 'down'], ['order', 'warning']]);
        const [ongoing] = viewOf({ components, notices: [
            maintenance('m', '2026-12-23T10:00:00Z', '2026-12-23T12:00:00Z', { status: 'in_progress' }),
        ] }).messages;
        assert.equal(ongoing.severity, 'down');
    });

    it('viser den når det bare finnes et planlagt vedlikehold', () => {
        const notices = [maintenance('m', '2026-12-23T22:00:00Z', '2026-12-23T23:00:00Z')];
        assert.deepEqual(ids(viewOf({ components: [live(OFFERS, 'major_outage')], notices })), ['offers', 'm']);
    });
});
