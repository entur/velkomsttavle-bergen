/**
 * Båndet under «en» i Vy-drakta, tegnet etter Vy sitt grafiske element
 * (design.vy.no/identitet/grafisk-element): et sammenhengende bånd i myk
 * bevegelse, med mørke kanter, hvite striper og en grønn i midten. Del av
 * rampenisse-spøken; se README.md.
 *
 * Båndet kommer tynt inn fra venstre kant av skjermen og blir bredt, som om
 * det kommer mot en. Hver stripe er en fylt polygon mellom to kanter som
 * følger senterlinjen, slik at tykkelsen kan vokse langs båndet. Med
 * strek-bredde kunne den ikke det.
 *
 * Uten JSX, slik at geometrien kan testes med `node --test`.
 */
export const BAND_VIEWBOX = '0 0 1000 100';

/**
 * Senterlinjen: to kubiske Bézier-kurver som møtes glatt i (560, 35). Den
 * ender vannrett, så den brede enden blir et rent loddrett kutt rett før «tur».
 */
const CURVES = [
    [[0, 85], [200, 100], [380, 5], [560, 35]],
    [[560, 35], [700, 58.3], [860, 58], [1000, 58]],
];

const SAMPLES_PER_CURVE = 40;

/** Halve bredden: 1.5 i starten, 28 i slutten. */
function halfWidth(u) {
    return 1.5 + 26.5 * Math.pow(u, 1.8);
}

/**
 * Stripene fra den ene kanten til den andre, som andeler av bredden fra -1
 * til 1.
 */
const STRIPES = [
    { tone: 'dark', from: -1, to: -0.56 },
    { tone: 'white', from: -0.56, to: -0.2 },
    { tone: 'green', from: -0.2, to: 0.2 },
    { tone: 'white', from: 0.2, to: 0.56 },
    { tone: 'dark', from: 0.56, to: 1 },
];

function bezier(c, t) {
    const m = 1 - t;
    const a = m * m * m;
    const b = 3 * m * m * t;
    const d = 3 * m * t * t;
    const e = t * t * t;
    return [
        a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0],
        a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1],
    ];
}

function derivative(c, t) {
    const m = 1 - t;
    const a = 3 * m * m;
    const b = 6 * m * t;
    const d = 3 * t * t;
    return [
        a * (c[1][0] - c[0][0]) + b * (c[2][0] - c[1][0]) + d * (c[3][0] - c[2][0]),
        a * (c[1][1] - c[0][1]) + b * (c[2][1] - c[1][1]) + d * (c[3][1] - c[2][1]),
    ];
}

/** Punkter langs senterlinjen, med normal og halv bredde. */
function centerline() {
    const result = [];
    const total = CURVES.length * SAMPLES_PER_CURVE;
    CURVES.forEach((curve, index) => {
        // Første punkt i neste kurve er siste i denne; hopp over duplikatet.
        const first = index === 0 ? 0 : 1;
        for (let i = first; i <= SAMPLES_PER_CURVE; i += 1) {
            const t = i / SAMPLES_PER_CURVE;
            const [x, y] = bezier(curve, t);
            const [dx, dy] = derivative(curve, t);
            const length = Math.hypot(dx, dy);
            const u = (index * SAMPLES_PER_CURVE + i) / total;
            result.push({ x, y, nx: -dy / length, ny: dx / length, half: halfWidth(u) });
        }
    });
    return result;
}

function round(value) {
    return Math.round(value * 10) / 10;
}

/**
 * Stripene som polygoner, i tegnerekkefølge. `points` er klar for
 * `<polygon points>`: den ene kanten fram, den andre tilbake.
 */
export function bandStripes() {
    const line = centerline();
    const edge = (fraction) => line.map((p) => `${round(p.x + p.nx * p.half * fraction)},${round(p.y + p.ny * p.half * fraction)}`);
    return STRIPES.map((stripe) => ({
        tone: stripe.tone,
        points: edge(stripe.from).concat(edge(stripe.to).reverse()).join(' '),
    }));
}

/** Bredden på «en» + «tur» i em, målt i nettleser med Vy Display. */
export const WORDMARK_WIDTH_EM = 2.29;

/**
 * Skriftstørrelsen på ordmerket: 26vh, men aldri bredere enn skjermen. Skjermen
 * i Bergen står på høykant, og der ville 26vh kuttet «e» og «r» i kantene.
 * `min()` virker fra Chromium 79.
 */
const FONT_VH = 26;
const FONT_MAX_VW = 38;

export const WORDMARK_FONT_SIZE = `min(${FONT_VH}vh, ${FONT_MAX_VW}vw)`;

/** Det samme som `WORDMARK_FONT_SIZE`, i piksler, for en gitt skjerm. */
export function wordmarkFontSizePx(width, height) {
    return Math.min((FONT_VH * height) / 100, (FONT_MAX_VW * width) / 100);
}
