import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';

/**
 * Holder oppryddingsoppskriften i README.md sann for koden utenfor denne mappa:
 *
 * - `// rampenisse` betyr «slett linja».
 * - `// rampenisse: drakt` betyr «tilbakestill linja til formen uten vy/drakt».
 *
 * Testfilene er unntatt: der står spøken i én `describe('vyDrakt')` som
 * slettes som en blokk.
 */
const SRC = new URL('..', import.meta.url).pathname;
const FLAG = /\bvy\b|\bdrakt\b|vyDrakt|VyDraktField|VyTopBand|vyPalettes|VY_HEADING|VY_STAFF_IMAGE|rampenisse\//;
const DECLARATION = /^\s*const (vy|drakt) = /;

function sourceFiles(dir) {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return name === 'rampenisse' ? [] : sourceFiles(path);
        return /\.(js|jsx)$/.test(name) ? [path] : [];
    });
}

function lines() {
    return sourceFiles(SRC).flatMap((file) =>
        readFileSync(file, 'utf8')
            .split('\n')
            .map((text, index) => ({ where: `${relative(SRC, file)}:${index + 1}`, text })),
    );
}

describe('rampenisse-merkene', () => {
    it('står på hver linje utenfor mappa som bruker drakta', () => {
        const untagged = lines().filter((l) => FLAG.test(l.text) && !l.text.includes('rampenisse'));
        assert.deepEqual(untagged.map((l) => l.where), []);
    });

    it('sier «tilbakestill», ikke «slett», på linjer der vy eller drakt velger mellom to ting', () => {
        const wrong = lines().filter(
            (l) =>
                /rampenisse(?!: drakt)/.test(l.text.replace(/rampenisse\//g, '')) &&
                /\b(vy|drakt)\b/.test(l.text.replace(/'[^']*'/g, '')) &&
                !DECLARATION.test(l.text),
        );
        assert.deepEqual(wrong.map((l) => l.where), []);
    });
});
