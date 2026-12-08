/**
 * Tidslinja for «rampenissen i skjermen». Del av rampenisse-spøken; se
 * README.md i mappa over.
 *
 * Både scenen som tegner videoen (`scene.js`) og tavla som flimrer i takt med
 * den (`RampenisseTopBand.jsx`) leser herfra, så gnistene i videoen og rykkene
 * i resten av tavla kommer samtidig.
 *
 * Historien, én loop på 10 sekunder:
 *   0–5 s    Logoen henger skjevt. Nissen skrur i fire tak; hvert tak gnistrer
 *            og løfter logoen et hakk.
 *   5–6.6 s  Logoen er rett. Nissen jubler.
 *   6.6 s    Skruen spretter ut, skjermen glitcher, logoen svinger ned igjen.
 *   6.6–10 s Nissen sukker og går i gang igjen.
 *
 * Alt er periodisk i LOOP_SECONDS, så siste bilde går rett over i første.
 */
export const LOOP_SECONDS = 10;
export const FPS = 25;

/** Hvor skjevt logoen henger når den er løs, i grader. */
export const MAX_DROOP = 14;

/** Når skruen spretter ut. */
export const POP_AT = 6.6;

/** De fire takene med skrutrekkeren. Det gnistrer mens de varer. */
export const sparkBursts = [
    { start: 0.5, end: 1.1 },
    { start: 1.8, end: 2.4 },
    { start: 3.1, end: 3.7 },
    { start: 4.4, end: 5.0 },
];

/** Når skjermen glitcher: hardt når skruen spretter, et etterskjelv litt etter. */
export const glitchWindows = [
    { start: POP_AT, end: 7.05 },
    { start: 8.3, end: 8.45 },
];

export function loopTime(t) {
    return ((t % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const easeInOut = (x) => {
    const c = clamp01(x);
    return c * c * (3 - 2 * c);
};

/** Hvor langt ut i et vindu vi er, 0..1, og -1 utenfor. */
export function progressIn(window, t) {
    if (t < window.start || t > window.end) return -1;
    return (t - window.start) / (window.end - window.start);
}

/** Hvor skjevt logoen henger ved tiden t, i grader (0 = rett). */
export function logoDroopAt(time) {
    const t = loopTime(time);
    if (t < POP_AT) {
        let tightened = 0;
        for (const burst of sparkBursts) {
            if (t >= burst.end) tightened += 1;
            else if (t > burst.start) tightened += easeInOut((t - burst.start) / (burst.end - burst.start));
        }
        return MAX_DROOP * (1 - tightened / sparkBursts.length);
    }
    // Svinger ned og demper seg rundt MAX_DROOP, ferdig lenge før loopen starter på nytt.
    const since = t - POP_AT;
    return MAX_DROOP - MAX_DROOP * Math.exp(-2.4 * since) * Math.cos(7.5 * since);
}

/** Flimring som bare består av hele svingninger per loop, så den er periodisk. */
function baseNoise(t) {
    const w = (2 * Math.PI) / LOOP_SECONDS;
    const n = Math.sin(w * 23 * t) * 0.5 + Math.sin(w * 61 * t + 1.3) * 0.3 + Math.sin(w * 137 * t + 0.4) * 0.2;
    return (n + 1) / 2; // 0..1
}

/**
 * Hvor mye resten av tavla skal flimre ved tiden t, 0..1.
 *
 * Svakt og ujevnt hele tiden, rykkvis mens det gnistrer, og kraftig når
 * skjermen glitcher.
 */
export function flimmerAt(time) {
    const t = loopTime(time);
    let f = 0.04 + 0.12 * Math.pow(baseNoise(t), 3);

    for (const burst of sparkBursts) {
        const p = progressIn(burst, t);
        if (p >= 0) {
            const stutter = Math.abs(Math.sin(p * Math.PI * 9));
            f = Math.max(f, 0.25 + 0.3 * stutter * Math.sin(p * Math.PI));
        }
    }
    for (const glitch of glitchWindows) {
        const p = progressIn(glitch, t);
        if (p >= 0) {
            f = Math.max(f, 0.7 + 0.3 * Math.abs(Math.sin(p * Math.PI * 5)));
        }
    }
    return clamp01(f);
}
