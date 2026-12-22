import { isMonthDay, osloClock, periodContains } from './schedule.js';

/**
 * Stemningsbildet i toppen: hver tavle har egne perioder for jul og de fire
 * årstidene. Jul kommer først i listen fordi den vinner over de andre når
 * periodene overlapper, og den viser hele julebildet (julelys, stjerne, snømann).
 */
export const SCENES = ['christmas', 'winter', 'spring', 'summer', 'autumn'];

/** Navnene på årstidene i admin, i samme rekkefølge som `SCENES`. */
export const SCENE_LABELS = {
    christmas: 'Jul',
    winter: 'Vinter',
    spring: 'Vår',
    summer: 'Sommer',
    autumn: 'Høst',
};

// Vinter slutter 02-29 slik at perioden dekker hele februar også i skuddår.
export const DEFAULT_SEASONS = Object.freeze({
    christmas: Object.freeze({ from: '12-01', to: '12-31' }),
    winter: Object.freeze({ from: '01-01', to: '02-29' }),
    spring: Object.freeze({ from: '03-01', to: '05-31' }),
    summer: Object.freeze({ from: '06-01', to: '08-31' }),
    autumn: Object.freeze({ from: '09-01', to: '11-30' }),
});

/**
 * Gir alltid alle fem årstidene. En årstid med ugyldig dato (eller som mangler)
 * får standardverdien, slik at én skrivefeil i admin ikke tar ned hele tavla.
 * Returnerer nye objekter, så kalleren kan endre dem uten å røre standarden.
 */
export function normalizeSeasons(value) {
    const source = value && typeof value === 'object' ? value : {};
    const result = {};
    for (const scene of SCENES) {
        const candidate = source[scene];
        const valid = candidate && typeof candidate === 'object'
            && isMonthDay(candidate.from) && isMonthDay(candidate.to);
        const picked = valid ? candidate : DEFAULT_SEASONS[scene];
        result[scene] = { from: picked.from, to: picked.to };
    }
    return result;
}

/**
 * Meteorologiske årstider, tre hele måneder hver. Brukes bare når ingen av
 * tavlas perioder treffer dagen, så skjermen aldri står uten landskap.
 * Gir aldri 'christmas': jul er et valg tavla gjør selv.
 */
const SEASON_BY_MONTH = [
    'winter', 'winter',
    'spring', 'spring', 'spring',
    'summer', 'summer', 'summer',
    'autumn', 'autumn', 'autumn',
    'winter',
];

/** Dato regnes i norsk tid, siden skjermen står i Norge uansett tidssone i nettleseren. */
export function sceneAt(date, seasons = DEFAULT_SEASONS) {
    const clock = osloClock(date);
    for (const scene of SCENES) {
        if (seasons[scene] && periodContains(seasons[scene], clock)) {
            return scene;
        }
    }
    return SEASON_BY_MONTH[clock.month - 1];
}

/** Landskapet bak scenen. Jul har ikke eget landskap, den bruker vinterens. */
export function landscapeOf(scene) {
    return scene === 'christmas' ? 'winter' : scene;
}
