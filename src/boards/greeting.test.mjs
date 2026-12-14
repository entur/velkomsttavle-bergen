import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { greetingAt } from './greeting.js';

// 2026-11-16 er en mandag, 2026-12-14 også.
describe('greetingAt', () => {
    it('følger klokka på hverdager', () => {
        assert.equal(greetingAt(new Date(2026, 10, 16, 8)), 'God morgen, vi ønsker deg en fin dag på kontoret!');
        assert.equal(greetingAt(new Date(2026, 10, 16, 12)), 'Entur gjør det enklere å reise kollektivt i hele Norge!');
        assert.equal(greetingAt(new Date(2026, 10, 16, 15)), 'Vel hjem. Håper du får en fin kveld!');
    });

    it('ønsker god helg fra fredag morgen til mandag klokka seks', () => {
        assert.equal(greetingAt(new Date(2026, 10, 20, 7)), 'Vi håper du får en strålende helg!');
        assert.equal(greetingAt(new Date(2026, 10, 22, 12)), 'Vi håper du får en strålende helg!');
        assert.equal(greetingAt(new Date(2026, 10, 16, 5)), 'Vi håper du får en strålende helg!');
    });

    it('ønsker god jul i desember', () => {
        assert.equal(greetingAt(new Date(2026, 11, 14, 8)), 'God morgen, og god jul!');
        assert.equal(greetingAt(new Date(2026, 11, 14, 12)), 'God jul fra alle oss i Entur!');
        assert.equal(greetingAt(new Date(2026, 11, 14, 15)), 'Vel hjem, og god jul!');
        assert.equal(greetingAt(new Date(2026, 11, 18, 12)), 'God jul, og en strålende helg!');
    });

    it('har ingen julehilsen i januar', () => {
        assert.equal(greetingAt(new Date(2027, 0, 4, 8)), 'God morgen, vi ønsker deg en fin dag på kontoret!');
    });
});
