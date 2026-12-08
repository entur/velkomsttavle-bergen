import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { FPS, LOOP_SECONDS } from './tidslinje.js';

/**
 * Rampenissen i toppfeltet er en animert WebP, ikke en video.
 *
 * Samsung-skjermen i Bergen (Tizen 6.5, Chromium 85) sluttet rundt
 * 7. desember 2026 å spille <video> i det hele tatt — også entur.mp4 på en
 * tom testside, med tidsavbrudd. Bilder tegnes av nettleseren selv og virker.
 * Disse testene holder toppfeltet unna videospilleren, og fila i formen
 * skjermen trenger: stående format, loop for alltid, én frame per tidssteg.
 */
const ROOT = new URL('../../..', import.meta.url).pathname;
const ANIMATION = '/rampenisse/fanget.webp';

/** Leser RIFF-chunkene i en WebP-fil. */
function chunks(buffer) {
    assert.equal(buffer.toString('ascii', 0, 4), 'RIFF');
    assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
    const found = [];
    let at = 12;
    while (at + 8 <= buffer.length) {
        const id = buffer.toString('ascii', at, at + 4);
        const size = buffer.readUInt32LE(at + 4);
        found.push({ id, data: buffer.subarray(at + 8, at + 8 + size) });
        at += 8 + size + (size % 2);
    }
    return found;
}

const u24 = (data, at) => data[at] | (data[at + 1] << 8) | (data[at + 2] << 16);

describe('rampenissen i toppfeltet', () => {
    it('vises som et bilde, ikke en video', () => {
        const band = readFileSync(new URL('../RampenisseTopBand.jsx', import.meta.url), 'utf8');
        assert.ok(band.includes(`"${ANIMATION}"`), `RampenisseTopBand skal vise ${ANIMATION}`);
        assert.ok(!band.includes('LoopingVideo'), 'RampenisseTopBand skal ikke bruke LoopingVideo');
        assert.ok(!/<video/.test(band), 'RampenisseTopBand skal ikke ha <video>');
    });

    it('har ingen gammel video liggende igjen', () => {
        assert.equal(existsSync(`${ROOT}public/rampenisse/fanget.mp4`), false);
    });

    describe('fanget.webp', () => {
        const all = chunks(readFileSync(`${ROOT}public${ANIMATION}`));

        it('er animert og 1080×768, toppfeltet på høykant', () => {
            const vp8x = all.find((c) => c.id === 'VP8X').data;
            assert.ok(vp8x[0] & 0x02, 'animasjonsflagget mangler');
            assert.equal(u24(vp8x, 4) + 1, 1080);
            assert.equal(u24(vp8x, 7) + 1, 768);
        });

        it('looper for alltid', () => {
            const anim = all.find((c) => c.id === 'ANIM').data;
            assert.equal(anim.readUInt16LE(4), 0);
        });

        it('varer én loop, så flimmeret på tavla følger den', () => {
            const frames = all.filter((c) => c.id === 'ANMF');
            const totalMs = frames.reduce((sum, f) => sum + u24(f.data, 12), 0);
            assert.equal(totalMs, LOOP_SECONDS * 1000);
            assert.equal(frames.length, LOOP_SECONDS * FPS);
        });
    });
});
