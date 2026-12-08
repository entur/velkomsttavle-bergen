import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LOOP_SECONDS, FPS, flimmerAt, glitchWindows, logoDroopAt, sparkBursts } from './tidslinje.js';

const inside = (windows, t) => windows.some((w) => t >= w.start && t <= w.end);
const samples = () => Array.from({ length: Math.round(LOOP_SECONDS / 0.01) + 1 }, (_, i) => i * 0.01);

describe('tidslinja for rampenissen i skjermen', () => {
    it('er 10 sekunder i 25 bilder/sek', () => {
        assert.equal(LOOP_SECONDS, 10);
        assert.equal(FPS, 25);
    });

    it('gjentar flimmeret hver loop', () => {
        for (let t = 0; t < LOOP_SECONDS; t += 0.13) {
            assert.ok(Math.abs(flimmerAt(t) - flimmerAt(t + LOOP_SECONDS)) < 1e-9, `t=${t}`);
        }
    });

    it('holder flimmeret mellom 0 og 1', () => {
        for (const t of samples()) {
            const f = flimmerAt(t);
            assert.ok(f >= 0 && f <= 1, `t=${t} f=${f}`);
        }
    });

    it('flimrer kraftig midt i hver glitch', () => {
        for (const w of glitchWindows) {
            assert.ok(flimmerAt((w.start + w.end) / 2) > 0.6, `glitch ${w.start}`);
        }
    });

    it('flimrer bare svakt utenom gnister og glitch', () => {
        for (const t of samples()) {
            if (inside(sparkBursts, t) || inside(glitchWindows, t)) continue;
            assert.ok(flimmerAt(t) < 0.25, `t=${t} f=${flimmerAt(t)}`);
        }
    });

    it('har logoen like skjev i starten og slutten av loopen', () => {
        assert.ok(Math.abs(logoDroopAt(0) - logoDroopAt(LOOP_SECONDS - 1e-6)) < 0.01);
    });

    it('får logoen rett før skruen spretter ut', () => {
        assert.ok(Math.abs(logoDroopAt(6.0)) < 0.01);
    });
});
