import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { VY_HEADING, VY_STAFF_IMAGE, vyPalettes } from './vyDrakt.js';
import { contrast } from '../testing/contrast.mjs';

const BANDS = ['top', 'middle', 'carousel', 'bottom'];

describe('vyPalettes', () => {
    it('gir teksten lesbar kontrast i alle fire feltene', () => {
        const palettes = vyPalettes();
        for (const band of BANDS) {
            const p = palettes[band];
            assert.ok(
                contrast(p.text, p.background) >= 4.5,
                `${band}: tekst mot bakgrunn er ${contrast(p.text, p.background).toFixed(2)}`,
            );
        }
    });

    it('gir progress-baren synlig kontrast', () => {
        const palettes = vyPalettes();
        for (const band of BANDS) {
            const p = palettes[band];
            assert.ok(
                contrast(p.accent, p.background) >= 1.5,
                `${band}: accent mot bakgrunn er ${contrast(p.accent, p.background).toFixed(2)}`,
            );
        }
    });

    // Entur-gul avvikstekst i avgangstavla er bare 4.37 mot mørkegrønn.
    // Lys flate gir fyll-varianten i warningStyle i stedet.
    it('holder karusellen lys, fordi gul avvikstekst er for svak mot mørkegrønn', () => {
        assert.equal(vyPalettes().carousel.mode, 'light');
    });
});

describe('konstantene', () => {
    it('har overskriften fra spesifikasjonen', () => {
        assert.equal(VY_HEADING, 'Velkommen om bord');
    });

    it('peker på konduktørnissen', () => {
        assert.equal(VY_STAFF_IMAGE, '/rampenisse/konduktornisse.svg');
    });
});
