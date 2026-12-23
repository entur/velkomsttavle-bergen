import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { healthColors } from './healthColors.js';
import { contrast } from '../testing/contrast.mjs';

const STATES = ['up', 'down', 'unknown', 'unreachable', 'checking', 'maintenance'];

describe('healthColors', () => {
    // 3 er WCAG-grensen for symboler. Symbolet er det som skiller tilstandene
    // for den som ikke ser forskjell på rødt og grønt.
    it('gir symbolet synlig kontrast mot merket', () => {
        for (const state of STATES) {
            const { fill, symbol } = healthColors(state);
            assert.ok(
                contrast(symbol, fill) >= 3,
                `${state}: symbol mot merke er ${contrast(symbol, fill).toFixed(2)}`,
            );
        }
    });

    it('skiller oppe, nede, sjekker og vedlikehold fra hverandre, og de to gule er like', () => {
        const fill = (state) => healthColors(state).fill;
        assert.equal(new Set(STATES.map(fill)).size, 5);
        assert.equal(fill('unknown'), fill('unreachable'));
    });

    it('gir grått for en tilstand den ikke kjenner, aldri grønt', () => {
        assert.deepEqual(healthColors('tull'), healthColors('checking'));
        assert.deepEqual(healthColors(undefined), healthColors('checking'));
        assert.deepEqual(healthColors('toString'), healthColors('checking'));
    });
});
