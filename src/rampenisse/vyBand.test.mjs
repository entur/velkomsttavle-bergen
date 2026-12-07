import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BAND_VIEWBOX, WORDMARK_WIDTH_EM, bandStripes, wordmarkFontSizePx } from './vyBand.js';

describe('ordmerket', () => {
    // Skjermen i Bergen står på høykant.
    it('får plass i bredden på en stående 1080×1920', () => {
        assert.ok(wordmarkFontSizePx(1080, 1920) * WORDMARK_WIDTH_EM <= 1080);
    });

    it('har samme størrelse som før på en liggende 1920×1080', () => {
        assert.equal(wordmarkFontSizePx(1920, 1080), 0.26 * 1080);
    });
});

function points(stripe) {
    return stripe.points.split(' ').map((pair) => pair.split(',').map(Number));
}

/** Avstanden mellom de to kantene av stripa ved én ende. */
function thicknessAt(stripe, end) {
    const pts = points(stripe);
    const half = pts.length / 2;
    const [a, b] = end === 'start' ? [pts[0], pts[pts.length - 1]] : [pts[half - 1], pts[half]];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

describe('bandStripes', () => {
    it('har stripene i Vy-rekkefølge: mørk, hvit, grønn, hvit, mørk', () => {
        assert.deepEqual(bandStripes().map((s) => s.tone), ['dark', 'white', 'green', 'white', 'dark']);
    });

    // Båndet kommer tynt inn fra kanten og blir bredt, som om det kommer mot en.
    it('er tynnere i starten enn i slutten', () => {
        for (const stripe of bandStripes()) {
            assert.ok(thicknessAt(stripe, 'start') * 4 < thicknessAt(stripe, 'end'), stripe.tone);
        }
    });

    it('holder seg innenfor viewBox', () => {
        const [x0, y0, w, h] = BAND_VIEWBOX.split(' ').map(Number);
        for (const stripe of bandStripes()) {
            for (const [x, y] of points(stripe)) {
                assert.ok(x >= x0 - 1 && x <= x0 + w + 1, `x=${x}`);
                assert.ok(y >= y0 && y <= y0 + h, `y=${y}`);
            }
        }
    });
});
