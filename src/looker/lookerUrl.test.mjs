import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isLookerShareLink, lookerEmbedUrl } from './lookerUrl.js';

const ID = 'e50f8ab6-81a7-454f-b945-cfc143fc37c1';
const EMBED = `https://datastudio.google.com/embed/reporting/${ID}`;

describe('lookerEmbedUrl', () => {
    it('gjør alle formene av adressen om til innbyggingsadressen', () => {
        for (const host of ['datastudio.google.com', 'lookerstudio.google.com']) {
            for (const path of [
                `/reporting/${ID}/page/TlJ0C`,
                `/reporting/${ID}/page/TlJ0C/`,
                `/reporting/${ID}/page/TlJ0C/edit`,
                `/reporting/${ID}/page/TlJ0C?s=abc&params=%7B%7D#x`,
                `/u/0/reporting/${ID}/page/TlJ0C`,
                `/embed/reporting/${ID}/page/TlJ0C`,
                `/embed/u/1/reporting/${ID}/page/TlJ0C`,
            ]) {
                assert.equal(lookerEmbedUrl(`https://${host}${path}`), `${EMBED}/page/TlJ0C`, host + path);
            }
        }
    });

    it('godtar en rapport uten side, sider med p_ foran, og luft rundt', () => {
        assert.equal(lookerEmbedUrl(`https://datastudio.google.com/reporting/${ID}`), EMBED);
        assert.equal(lookerEmbedUrl(`https://datastudio.google.com/reporting/${ID}/edit`), EMBED);
        assert.equal(lookerEmbedUrl(` ${EMBED}/page/p_ab12cd `), `${EMBED}/page/p_ab12cd`);
    });

    // Slik Google gir den fra «Bygg inn rapport», med kolon etter domenet.
    it('godtar hele innbyggingskoden, og adressen fra den', () => {
        const src = `https://datastudio.google.com:/embed/reporting/${ID}/page/TlJ0C`;
        assert.equal(lookerEmbedUrl(src), `${EMBED}/page/TlJ0C`);
        assert.equal(lookerEmbedUrl(
            `<iframe width="600" height="1040" src="${src}" frameborder="0" style="border:0" allowfullscreen sandbox="allow-scripts"></iframe>`,
        ), `${EMBED}/page/TlJ0C`);
        assert.equal(lookerEmbedUrl('<iframe src="https://evil.no/embed/reporting/1234567890"></iframe>'), null);
        assert.equal(lookerEmbedUrl(`<iframe data-x="1"></iframe>${src}`), null);
    });

    it('er stabil: resultatet gir seg selv', () => {
        assert.equal(lookerEmbedUrl(`${EMBED}/page/TlJ0C`), `${EMBED}/page/TlJ0C`);
    });

    it('avviser alt annet', () => {
        for (const value of [
            '', '   ', 'tull', null, undefined, 42, {},
            `http://datastudio.google.com/reporting/${ID}`,
            `https:datastudio.google.com/reporting/${ID}`,
            `https://datastudio.google.com.evil.no/reporting/${ID}`,
            `https://evil.no/datastudio.google.com/reporting/${ID}`,
            `https://evil.no/reporting/${ID}`,
            `https://ola:hemmelig@datastudio.google.com/reporting/${ID}`,
            `https://datastudio.google.com@evil.no/reporting/${ID}`,
            `https://datastudio.google.com:8443/reporting/${ID}`,
            'https://datastudio.google.com/',
            'https://datastudio.google.com/s/abc123',
            'https://datastudio.google.com/reporting/',
            'https://datastudio.google.com/reporting/a%2F..%2Fb1234567',
            `https://datastudio.google.com/reporting/${ID}/page/`,
            `https://datastudio.google.com/reporting/${ID}/page/a b`,
            `https://datastudio.google.com/explorer/${ID}`,
            'javascript:alert(1)',
        ]) {
            assert.equal(lookerEmbedUrl(value), null, String(value));
        }
    });
});

describe('isLookerShareLink', () => {
    it('kjenner igjen en kort delingslenke', () => {
        assert.equal(isLookerShareLink('https://lookerstudio.google.com/s/abc123'), true);
        assert.equal(isLookerShareLink(' https://datastudio.google.com/s/abc123 '), true);
        assert.equal(isLookerShareLink('https://evil.no/s/abc123'), false);
        assert.equal(isLookerShareLink(`https://datastudio.google.com/reporting/${ID}`), false);
        assert.equal(isLookerShareLink(null), false);
    });
});
