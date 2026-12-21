import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { activeScreen } from './activeScreen.js';

const FOKUSTID = { days: [3, 4], time: { from: '12:00', to: '14:00' } };
const WED_1230 = new Date('2026-12-23T11:30:00Z');
const WED_1500 = new Date('2026-12-23T14:00:00Z');

const focus = { id: 'f', type: 'text', title: 'Fokustid', schedule: FOKUSTID };
const welcome = { id: 'w', type: 'welcome', schedule: null };

describe('activeScreen', () => {
    it('tar med begge i rekkefølge i fokustiden og bare welcome etter', () => {
        const screen = { top: [focus, welcome], middle: [], bottom: [] };
        assert.deepEqual(activeScreen(screen, WED_1230).top, [focus, welcome]);
        assert.deepEqual(activeScreen(screen, WED_1500).top, [welcome]);
    });

    it('gir tom middle når alt i midten er utenfor tid', () => {
        const screen = { top: [], middle: [focus], bottom: [] };
        assert.deepEqual(activeScreen(screen, WED_1500).middle, []);
    });

    it('tar alltid med elementer uten schedule', () => {
        const screen = { top: [welcome], middle: [welcome], bottom: [welcome] };
        const out = activeScreen(screen, WED_1500);
        assert.deepEqual(out, { top: [welcome], middle: [welcome], bottom: [welcome] });
    });

    it('gir samme objekter og endrer ikke input', () => {
        const screen = { top: [focus, welcome], middle: [], bottom: [] };
        const out = activeScreen(screen, WED_1500);
        assert.equal(out.top[0], welcome);
        assert.equal(screen.top.length, 2);
    });

    it('tåler manglende felt og manglende screen', () => {
        assert.deepEqual(activeScreen({ top: [welcome] }, WED_1230), { top: [welcome], middle: [], bottom: [] });
        assert.deepEqual(activeScreen({ top: 'x', middle: null }, WED_1230), { top: [], middle: [], bottom: [] });
        assert.deepEqual(activeScreen(null, WED_1230), { top: [], middle: [], bottom: [] });
        assert.deepEqual(activeScreen(undefined, WED_1230), { top: [], middle: [], bottom: [] });
    });
});
