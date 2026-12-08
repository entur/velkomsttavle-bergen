/**
 * Tegner «rampenissen i skjermen» på et canvas, ett bilde om gangen.
 * Del av rampenisse-spøken; se README.md i mappa over.
 *
 * Vi ser inn i skjermen: kretskort, kabler og glass foran. Rampenissen er
 * klippet ut av et bilde av dukka og animert som en papirdukke: kroppen flytter
 * og vipper seg, og høyre arm (sett fra oss) roterer om skulderen med en
 * skrutrekker i votten. Entur-logoen henger på en plate i én skrue, og han
 * skrur den andre enden fast. Hva som skjer når, står i `tidslinje.js`.
 *
 * `window.renderFrame(i)` tegner bilde i (0..LOOP_SECONDS*FPS-1) og gir det
 * tilbake som PNG-data-URL. `window.sceneReady` er et løfte som er oppfylt når
 * bildene er lastet.
 */
import {
    FPS,
    LOOP_SECONDS,
    MAX_DROOP,
    POP_AT,
    easeInOut,
    glitchWindows,
    logoDroopAt,
    loopTime,
    progressIn,
    sparkBursts,
} from './tidslinje.js';

// Toppfeltet er 100vw × 40vh. Skjermen i Bergen står på høykant (1080×1920),
// så feltet er 1080×768 der.
const W = 1080;
const H = 768;
/** Overkanten av skjermrammen nederst, som nissen sitter på. */
const LEDGE_Y = 736;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const canvas = document.getElementById('scene');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

// ---------------------------------------------------------------- tilfeldig, men likt hver gang

function rng(seed) {
    let a = seed | 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Fant ikke ${src}`));
        img.src = src;
    });
}

function layer(w = W, h = H) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

const mix = (a, b, x) => a + (b - a) * x;

// ---------------------------------------------------------------- dukka

/** Skulderleddet i bildekoordinater: armen roterer om dette punktet. */
const PIVOT = { x: 376, y: 430 };
const SHOULDER_RADIUS = 48;
/** Spissen på skrutrekkeren, i bildekoordinater når armen henger rett ned. */
const TIP = { x: 378, y: 945 };
const DOLL_SCALE = 0.72;
const DOLL_ORIGIN = { x: 40, y: 40 };
const REACH = Math.hypot(TIP.x - PIVOT.x, TIP.y - PIVOT.y) * DOLL_SCALE;
const ARM_BASE_ANGLE = Math.atan2(TIP.y - PIVOT.y, TIP.x - PIVOT.x);

/** Fjerner den hvite bakgrunnen: flomfyll fra kanten over nesten-hvite piksler. */
function cutOut(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = layer(w, h);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, w, h);
    const px = data.data;
    const white = (i) => px[i * 4] >= 238 && px[i * 4 + 1] >= 238 && px[i * 4 + 2] >= 238;

    const bg = new Uint8Array(w * h);
    const stack = [];
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
    while (stack.length) {
        const i = stack.pop();
        if (bg[i] || !white(i)) continue;
        bg[i] = 1;
        const x = i % w;
        if (x > 0) stack.push(i - 1);
        if (x < w - 1) stack.push(i + 1);
        if (i >= w) stack.push(i - w);
        if (i < w * (h - 1)) stack.push(i + w);
    }

    // Myk kant: to piksler inn fra bakgrunnen blir delvis gjennomsiktige.
    const dist = new Uint8Array(w * h).fill(255);
    for (let i = 0; i < w * h; i++) if (bg[i]) dist[i] = 0;
    for (let pass = 1; pass <= 2; pass++) {
        for (let i = 0; i < w * h; i++) {
            if (dist[i] !== 255) continue;
            const x = i % w;
            const near =
                (x > 0 && dist[i - 1] === pass - 1) ||
                (x < w - 1 && dist[i + 1] === pass - 1) ||
                (i >= w && dist[i - w] === pass - 1) ||
                (i < w * (h - 1) && dist[i + w] === pass - 1);
            if (near) dist[i] = pass;
        }
    }
    for (let i = 0; i < w * h; i++) {
        if (dist[i] === 0) px[i * 4 + 3] = 0;
        else if (dist[i] === 1) px[i * 4 + 3] = 90;
        else if (dist[i] === 2) px[i * 4 + 3] = 200;
    }
    g.putImageData(data, 0, 0);
    return c;
}

function armPath(g) {
    g.beginPath();
    g.arc(PIVOT.x, PIVOT.y, SHOULDER_RADIUS, Math.PI, TAU);
    g.lineTo(426, PIVOT.y + 10);
    g.lineTo(426, 760);
    // Rundt bunnen av votten, så filtbuksa bak ikke blir med.
    g.lineTo(415, 790);
    g.lineTo(380, 796);
    g.lineTo(350, 786);
    g.lineTo(338, 760);
    g.lineTo(338, 700);
    g.lineTo(326, 640);
    g.lineTo(328, PIVOT.y);
    g.closePath();
}

/** Deler dukka i kropp og arm. Hullet bak votten tettes med filt fra beinet ved siden av. */
function splitDoll(doll) {
    const w = doll.width;
    const h = doll.height;

    const arm = layer(w, h);
    const a = arm.getContext('2d');
    armPath(a);
    a.clip();
    a.drawImage(doll, 0, 0);

    const body = layer(w, h);
    const b = body.getContext('2d');
    b.drawImage(doll, 0, 0);
    b.globalCompositeOperation = 'destination-out';
    armPath(b);
    b.fill();
    // Låret som skjules bak votten: filt fra venstre del av samme bein, bare
    // der armen lå over beinet. Beinets ytterkant går skrått inn bak votten,
    // omtrent fra (325, 630) til (410, 840) i bildet.
    b.save();
    armPath(b);
    b.clip();
    b.beginPath();
    b.moveTo(300, 630);
    b.lineTo(326, 630);
    b.lineTo(337, 705);
    b.lineTo(378, 782);
    b.lineTo(410, 840);
    b.lineTo(300, 840);
    b.closePath();
    b.clip();
    b.globalCompositeOperation = 'destination-over';
    b.drawImage(doll, 245, 640, 85, 200, 326, 640, 85, 200);
    b.restore();

    return { body, arm };
}

/** Skrutrekkeren i armens koordinater (bildepiksler). Votten tegnes over skaftet etterpå. */
function drawScrewdriver(g, twist) {
    // Stål
    const shaft = g.createLinearGradient(TIP.x - 5, 0, TIP.x + 5, 0);
    shaft.addColorStop(0, '#8a8f99');
    shaft.addColorStop(0.45, '#f4f6fa');
    shaft.addColorStop(1, '#6b707a');
    g.fillStyle = shaft;
    g.fillRect(TIP.x - 5, 830, 10, TIP.y - 830 - 8);
    g.beginPath();
    g.moveTo(TIP.x - 5, TIP.y - 8);
    g.lineTo(TIP.x + 5, TIP.y - 8);
    g.lineTo(TIP.x + 3, TIP.y);
    g.lineTo(TIP.x - 3, TIP.y);
    g.closePath();
    g.fill();

    // Skaft: rødt og gult, med striper som går rundt når han skrur.
    const x0 = TIP.x - 19;
    const hw = 38;
    g.save();
    g.beginPath();
    g.roundRect(x0, 712, hw, 128, 14);
    g.clip();
    g.fillStyle = '#e8312f';
    g.fillRect(x0, 712, hw, 128);
    g.fillStyle = '#ffd23f';
    for (let k = -1; k < 4; k++) {
        const sx = x0 + ((k * 13 + twist * 13) % 52 + 52) % 52 - 8;
        g.fillRect(sx, 712, 5, 128);
    }
    const shade = g.createLinearGradient(x0, 0, x0 + hw, 0);
    shade.addColorStop(0, 'rgba(0,0,0,0.35)');
    shade.addColorStop(0.4, 'rgba(255,255,255,0.15)');
    shade.addColorStop(1, 'rgba(0,0,0,0.4)');
    g.fillStyle = shade;
    g.fillRect(x0, 712, hw, 128);
    g.restore();
}

// ---------------------------------------------------------------- logoplata

const HINGE = { x: 1000, y: 72 };
const SCREW_SPAN = 400;
const PLATE = { left: -SCREW_SPAN - 55, top: -38, width: SCREW_SPAN + 110, height: 222 };

function freeScrewAt(droopDeg) {
    const a = droopDeg * DEG;
    return { x: HINGE.x - SCREW_SPAN * Math.cos(a), y: HINGE.y + SCREW_SPAN * Math.sin(a) };
}

function drawScrew(g, x, y, r, angle) {
    const head = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    head.addColorStop(0, '#f2f4f8');
    head.addColorStop(1, '#7c818c');
    g.fillStyle = head;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.strokeStyle = '#3d4049';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x + Math.cos(angle) * r * 0.7, y + Math.sin(angle) * r * 0.7);
    g.lineTo(x - Math.cos(angle) * r * 0.7, y - Math.sin(angle) * r * 0.7);
    g.moveTo(x + Math.cos(angle + Math.PI / 2) * r * 0.7, y + Math.sin(angle + Math.PI / 2) * r * 0.7);
    g.lineTo(x - Math.cos(angle + Math.PI / 2) * r * 0.7, y - Math.sin(angle + Math.PI / 2) * r * 0.7);
    g.stroke();
}

/**
 * logo.svg har viewBox 800×400, men ingen width/height, så Chrome gir den en
 * naturlig størrelse på 300×150. Den tegnes derfor opp på et eget lerret i
 * kjent størrelse før vi skjærer ut av den.
 */
const LOGO_SCALE = 2;
function rasterizeLogo(img) {
    const c = layer(800 * LOGO_SCALE, 400 * LOGO_SCALE);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
}

function drawPlate(g, logo, droopDeg, freeScrewSize, screwTurn) {
    g.save();
    g.translate(HINGE.x, HINGE.y);
    g.rotate(-droopDeg * DEG);

    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 24;
    g.shadowOffsetX = 14;
    g.shadowOffsetY = 16;
    g.fillStyle = '#181c56';
    g.beginPath();
    g.roundRect(PLATE.left, PLATE.top, PLATE.width, PLATE.height, 10);
    g.fill();
    g.shadowColor = 'transparent';

    g.strokeStyle = '#3a40a0';
    g.lineWidth = 3;
    g.stroke();
    const sheen = g.createLinearGradient(0, PLATE.top, 0, PLATE.top + PLATE.height);
    sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.15)');
    g.fillStyle = sheen;
    g.fill();

    // Logoen: innholdet i logo.svg ligger omtrent i x 139–680, y 120–278 av
    // 800×400. `logo` er tegnet opp i LOGO_SCALE ganger den størrelsen.
    const sx = 126 * LOGO_SCALE;
    const sy = 108 * LOGO_SCALE;
    const sw = 568 * LOGO_SCALE;
    const sh = 182 * LOGO_SCALE;
    const dw = 430;
    const dh = (dw * sh) / sw;
    g.drawImage(logo, sx, sy, sw, sh, PLATE.left + (PLATE.width - dw) / 2, 28, dw, dh);

    // Skruehullene i bunnen står tomme, som om de aldri ble skrudd i.
    g.fillStyle = '#0a0c2a';
    for (const hx of [-SCREW_SPAN, 0]) {
        g.beginPath();
        g.arc(hx, PLATE.top + PLATE.height - 22, 7, 0, TAU);
        g.fill();
    }
    g.beginPath();
    g.arc(-SCREW_SPAN, 0, 8, 0, TAU);
    g.fill();

    drawScrew(g, 0, 0, 12, 0.6);
    if (freeScrewSize > 0) drawScrew(g, -SCREW_SPAN, 0, 12 * freeScrewSize, screwTurn);
    g.restore();
}

// ---------------------------------------------------------------- bakgrunnen: inni skjermen

function buildBoard() {
    const c = layer();
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b0f30');
    bg.addColorStop(1, '#05071a');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const r = rng(7);
    const traces = [];
    const STEP = 24;
    const dirs = [
        [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
    ];
    for (let n = 0; n < 90; n++) {
        let x = Math.round((r() * W) / STEP) * STEP;
        let y = Math.round((r() * H) / STEP) * STEP;
        const pts = [[x, y]];
        let d = Math.floor(r() * 4);
        for (let s = 0; s < 3 + Math.floor(r() * 4); s++) {
            const len = (2 + Math.floor(r() * 6)) * STEP;
            if (r() < 0.5) d = (d + (r() < 0.5 ? 4 : 1)) % 8;
            x += dirs[d][0] * len;
            y += dirs[d][1] * len;
            pts.push([x, y]);
        }
        traces.push(pts);
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const pts of traces) {
        g.strokeStyle = 'rgba(70, 200, 175, 0.16)';
        g.lineWidth = 3;
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
        g.fillStyle = 'rgba(70, 200, 175, 0.28)';
        for (const [x, y] of [pts[0], pts[pts.length - 1]]) {
            g.beginPath();
            g.arc(x, y, 5, 0, TAU);
            g.fill();
        }
    }

    const chips = [
        { x: 860, y: 370, w: 180, h: 110, label: 'TAVLE-CPU' },
        { x: 620, y: 480, w: 200, h: 120, label: 'BRIKKE 404' },
        { x: 880, y: 570, w: 150, h: 100, label: 'VIDEO' },
        { x: 420, y: 600, w: 130, h: 90, label: 'JUL-RAM' },
    ];
    for (const chip of chips) {
        g.fillStyle = 'rgba(160, 170, 210, 0.35)';
        for (let k = 0; k < 8; k++) {
            const px = chip.x + 14 + (k * (chip.w - 28)) / 7;
            g.fillRect(px - 3, chip.y - 10, 6, 10);
            g.fillRect(px - 3, chip.y + chip.h, 6, 10);
        }
        g.fillStyle = '#10132e';
        g.strokeStyle = '#262b5c';
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(chip.x, chip.y, chip.w, chip.h, 6);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(200, 205, 240, 0.35)';
        g.font = '600 18px ui-monospace, Menlo, monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(chip.label, chip.x + chip.w / 2, chip.y + chip.h / 2);
    }
    return { canvas: c, traces };
}

function pointAlong(pts, f) {
    const lens = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
        const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        lens.push(l);
        total += l;
    }
    let d = f * total;
    for (let i = 1; i < pts.length; i++) {
        if (d <= lens[i - 1]) {
            const k = d / lens[i - 1];
            return [mix(pts[i - 1][0], pts[i][0], k), mix(pts[i - 1][1], pts[i][1], k)];
        }
        d -= lens[i - 1];
    }
    return pts[pts.length - 1];
}

/** Strøm som går langs noen av lederne. Heltall runder per loop, så den er periodisk. */
function drawPulses(g, traces, t) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < traces.length; i += 4) {
        const laps = 1 + (i % 3);
        const f = (t / LOOP_SECONDS * laps + i * 0.137) % 1;
        const [x, y] = pointAlong(traces[i], f);
        const glow = g.createRadialGradient(x, y, 0, x, y, 14);
        glow.addColorStop(0, 'rgba(140, 255, 225, 0.55)');
        glow.addColorStop(1, 'rgba(140, 255, 225, 0)');
        g.fillStyle = glow;
        g.fillRect(x - 14, y - 14, 28, 28);
    }
    g.restore();
}

const LEDS = [
    { x: 660, y: 440, color: [255, 89, 89], m: 7 },
    { x: 690, y: 440, color: [80, 255, 160], m: 11 },
    { x: 1000, y: 530, color: [255, 210, 63], m: 5 },
    { x: 1030, y: 530, color: [80, 255, 160], m: 13 },
    { x: 450, y: 560, color: [255, 89, 89], m: 3 },
    { x: 960, y: 700, color: [120, 180, 255], m: 9 },
];

function drawLeds(g, t) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    LEDS.forEach((led, i) => {
        const on = Math.sin((TAU * led.m * t) / LOOP_SECONDS + i) > 0.2;
        const [r, gr, b] = led.color;
        const a = on ? 0.9 : 0.15;
        const glow = g.createRadialGradient(led.x, led.y, 0, led.x, led.y, 16);
        glow.addColorStop(0, `rgba(${r},${gr},${b},${a})`);
        glow.addColorStop(1, `rgba(${r},${gr},${b},0)`);
        g.fillStyle = glow;
        g.fillRect(led.x - 16, led.y - 16, 32, 32);
    });
    g.restore();
}

const CABLES = [
    { x0: 20, x1: 150, sag: 330, color: '#c0392b', w: 9, phase: 0 },
    { x0: 400, x1: 520, sag: 240, color: '#1f2a44', w: 12, phase: 1.3 },
    { x0: 560, x1: 680, sag: 60, color: '#f1c40f', w: 7, phase: 2.1 },
    { x0: 1035, x1: 1075, sag: 460, color: '#2c3e50', w: 14, phase: 0.6 },
];

function drawCables(g, t) {
    g.save();
    g.lineCap = 'round';
    for (const c of CABLES) {
        const sway = Math.sin((TAU * 2 * t) / LOOP_SECONDS + c.phase) * 12;
        g.strokeStyle = 'rgba(0,0,0,0.45)';
        g.lineWidth = c.w + 4;
        g.beginPath();
        g.moveTo(c.x0 + 6, -10);
        g.bezierCurveTo(c.x0 + sway + 6, c.sag + 8, c.x1 + sway + 6, c.sag + 8, c.x1 + 6, -10);
        g.stroke();
        g.strokeStyle = c.color;
        g.lineWidth = c.w;
        g.beginPath();
        g.moveTo(c.x0, -10);
        g.bezierCurveTo(c.x0 + sway, c.sag, c.x1 + sway, c.sag, c.x1, -10);
        g.stroke();
    }
    g.restore();
}

/** Skjermrammen nederst, sett innenfra. Nissen sitter på den. */
function drawLedge(g) {
    const edge = g.createLinearGradient(0, LEDGE_Y, 0, H);
    edge.addColorStop(0, '#2a2e4a');
    edge.addColorStop(0.25, '#151831');
    edge.addColorStop(1, '#07091a');
    g.fillStyle = edge;
    g.fillRect(0, LEDGE_Y, W, H - LEDGE_Y);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(0, LEDGE_Y, W, 2);
}

// ---------------------------------------------------------------- gnister

function sparkIntensity(t) {
    for (const burst of sparkBursts) {
        const p = progressIn(burst, t);
        if (p >= 0) return Math.sin(p * Math.PI) * (0.6 + 0.4 * Math.abs(Math.sin(p * 40)));
    }
    return 0;
}

const SPARKS = sparkBursts.flatMap((burst, b) => {
    const r = rng(100 + b);
    return Array.from({ length: 70 }, () => ({
        born: mix(burst.start, burst.end, r()),
        angle: -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.5,
        speed: 180 + r() * 420,
        life: 0.25 + r() * 0.5,
    }));
});

function drawSparks(g, t, at) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (const s of SPARKS) {
        const age = t - s.born;
        if (age < 0 || age > s.life) continue;
        const vx = Math.cos(s.angle) * s.speed;
        const vy = Math.sin(s.angle) * s.speed;
        const x = at.x + vx * age;
        const y = at.y + vy * age + 0.5 * 1100 * age * age;
        const k = age / s.life;
        const tail = 0.035;
        const px = x - vx * tail;
        const py = y - (vy + 1100 * age) * tail;
        const hot = Math.round(255 - k * 120);
        g.strokeStyle = `rgba(255, ${hot}, ${Math.round(140 - k * 140)}, ${1 - k})`;
        g.lineWidth = 3 - k * 2;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(x, y);
        g.stroke();
    }
    const flash = sparkIntensity(t);
    if (flash > 0) {
        const radius = 40 + flash * 90;
        const glow = g.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
        glow.addColorStop(0, `rgba(255, 250, 220, ${0.9 * flash})`);
        glow.addColorStop(0.3, `rgba(255, 190, 90, ${0.45 * flash})`);
        glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
        g.fillStyle = glow;
        g.fillRect(at.x - radius, at.y - radius, radius * 2, radius * 2);
    }
    g.restore();
}

// ---------------------------------------------------------------- nissens bevegelser

const REST_DIRECTION = 75 * DEG; // armen henger ned langs siden
const CHEER_DIRECTION = -65 * DEG; // armen i været

function trackingDirection(at, shoulder) {
    return Math.atan2(at.y - shoulder.y, at.x - shoulder.x);
}

/** Armen strekkes litt i stedet for at nissen flytter seg, så han blir sittende. */
const clampStretch = (x) => Math.min(1.12, Math.max(0.9, x));

/**
 * Hvor nissen er og hvor armen peker ved tiden t: retningen fra skulder til
 * skrutrekkerspiss, hvor mye armen strekkes for å nå skruen, og hvor mye
 * kroppen hopper og vipper.
 */
function pose(t, droop) {
    const shoulder = {
        x: DOLL_ORIGIN.x + PIVOT.x * DOLL_SCALE,
        y: DOLL_ORIGIN.y + PIVOT.y * DOLL_SCALE,
    };
    const reachFor = (at) => ({
        direction: trackingDirection(at, shoulder),
        stretch: clampStretch(Math.hypot(at.x - shoulder.x, at.y - shoulder.y) / REACH),
    });

    const work = reachFor(freeScrewAt(droop));
    let direction = work.direction;
    let stretch = work.stretch;
    let dx = 0;
    let dy = 0;
    let tilt = 0;
    let twist = 0;

    for (const burst of sparkBursts) {
        const p = progressIn(burst, t);
        if (p >= 0) {
            direction += Math.sin(p * Math.PI * 10) * 0.035;
            dx += Math.sin(p * Math.PI * 10) * 3;
            twist = p * 6;
        }
    }

    if (t >= 5.0 && t < POP_AT) {
        // Jubel: armen opp, to små hopp, så slipper han.
        const raise = easeInOut((t - 5.15) / 0.3);
        const up = raise * (1 - easeInOut((t - 6.25) / 0.3));
        const wave = Math.sin((t - 5.15) * 14) * 0.18 * up;
        direction = mix(direction, CHEER_DIRECTION + wave, up);
        stretch = mix(stretch, 1, raise);
        const hop = t > 5.3 && t < 6.2 ? Math.abs(Math.sin(((t - 5.3) / 0.45) * Math.PI)) : 0;
        dy -= hop * 18;
        const down = easeInOut((t - 6.25) / 0.3);
        direction = mix(direction, REST_DIRECTION, down);
    } else if (t >= POP_AT) {
        const since = t - POP_AT;
        // Skvetter når skruen spretter, synker sammen, og går i gang igjen.
        const startle = Math.exp(-since * 6) * Math.sin(since * 30);
        const slump = easeInOut((t - 7.0) / 0.6) * (1 - easeInOut((t - 8.6) / 0.7));
        const back = easeInOut((t - 8.6) / 1.0);
        const start = reachFor(freeScrewAt(MAX_DROOP));
        direction = mix(REST_DIRECTION - startle * 0.4, start.direction, back);
        stretch = mix(1, start.stretch, back);
        dy = -Math.max(0, startle) * 16 + slump * 10;
        tilt = slump * 4 * DEG;
    }

    return { dx, dy, tilt, direction, twist, stretch };
}

// ---------------------------------------------------------------- glitch og glass

function applyGlitch(g, t, still, strength, seed) {
    const r = rng(seed);
    // Den gamle videoen prøver å komme fram, i striper.
    g.save();
    g.globalAlpha = 0.5 * strength;
    for (let k = 0; k < 7; k++) {
        const y = r() * H;
        const h = 8 + r() * 60;
        const off = (r() - 0.5) * 160 * strength;
        g.drawImage(still, 0, (y / H) * still.height, still.width, (h / H) * still.height, off, y, W, h);
    }
    g.restore();

    // Forskyv bånd sidelengs og del fargekanalene.
    const img = g.getImageData(0, 0, W, H);
    const src = new Uint8ClampedArray(img.data);
    const out = img.data;
    const bands = 5 + Math.floor(r() * 6);
    for (let b = 0; b < bands; b++) {
        const y0 = Math.floor(r() * H);
        const y1 = Math.min(H, y0 + 4 + Math.floor(r() * 50));
        const shift = Math.round((r() - 0.5) * 140 * strength);
        const split = Math.round(6 + r() * 14 * strength);
        for (let y = y0; y < y1; y++) {
            for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                const sr = (y * W + Math.min(W - 1, Math.max(0, x - shift - split))) * 4;
                const sg = (y * W + Math.min(W - 1, Math.max(0, x - shift))) * 4;
                const sb = (y * W + Math.min(W - 1, Math.max(0, x - shift + split))) * 4;
                out[i] = src[sr];
                out[i + 1] = src[sg + 1];
                out[i + 2] = src[sb + 2];
            }
        }
    }
    g.putImageData(img, 0, 0);
}

let glass = null;
function buildGlass() {
    const c = layer();
    const g = c.getContext('2d');
    // Subpikslene i panelet, svakt.
    for (let x = 0; x < W; x += 3) {
        g.fillStyle = ['rgba(255,0,0,0.035)', 'rgba(0,255,0,0.035)', 'rgba(0,80,255,0.035)'][(x / 3) % 3];
        g.fillRect(x, 0, 1, H);
    }
    for (let y = 0; y < H; y += 3) {
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(0, y, W, 1);
    }
    // Refleks i glasset.
    const refl = g.createLinearGradient(0, 0, W, H * 1.4);
    refl.addColorStop(0.0, 'rgba(255,255,255,0)');
    refl.addColorStop(0.18, 'rgba(255,255,255,0.07)');
    refl.addColorStop(0.24, 'rgba(255,255,255,0)');
    refl.addColorStop(0.62, 'rgba(255,255,255,0)');
    refl.addColorStop(0.7, 'rgba(255,255,255,0.05)');
    refl.addColorStop(0.73, 'rgba(255,255,255,0)');
    g.fillStyle = refl;
    g.fillRect(0, 0, W, H);
    // Mørkere i kantene.
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.6, W / 2, H / 2, W * 0.6);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    return c;
}

// ---------------------------------------------------------------- én frame

let assets = null;
const dollLayer = layer();
const dl = dollLayer.getContext('2d');

function drawDoll(t, droop) {
    const { body, arm } = assets;
    const p = pose(t, droop);
    dl.clearRect(0, 0, W, H);
    dl.save();
    const shoulderX = DOLL_ORIGIN.x + PIVOT.x * DOLL_SCALE + p.dx;
    const shoulderY = DOLL_ORIGIN.y + PIVOT.y * DOLL_SCALE + p.dy;
    // Kroppen vipper om hoftene, nede ved skjermkanten.
    const hipX = DOLL_ORIGIN.x + 213 * DOLL_SCALE + p.dx;
    const hipY = LEDGE_Y;
    dl.translate(hipX, hipY);
    dl.rotate(p.tilt);
    dl.translate(-hipX, -hipY);

    dl.save();
    dl.translate(DOLL_ORIGIN.x + p.dx, DOLL_ORIGIN.y + p.dy);
    dl.scale(DOLL_SCALE, DOLL_SCALE);
    dl.drawImage(body, 0, 0);
    dl.restore();

    dl.save();
    dl.translate(shoulderX, shoulderY);
    dl.rotate(p.direction - ARM_BASE_ANGLE);
    dl.scale(DOLL_SCALE, DOLL_SCALE * p.stretch);
    dl.translate(-PIVOT.x, -PIVOT.y);
    drawScrewdriver(dl, p.twist);
    dl.drawImage(arm, 0, 0);
    dl.restore();
    dl.restore();

    // Lyset inni skjermen: litt blått, og varmt når det gnistrer.
    dl.save();
    dl.globalCompositeOperation = 'source-atop';
    dl.fillStyle = 'rgba(20, 30, 90, 0.28)';
    dl.fillRect(0, 0, W, H);
    const flash = sparkIntensity(t);
    if (flash > 0) {
        dl.globalCompositeOperation = 'lighter';
        const at = freeScrewAt(droop);
        const warm = dl.createRadialGradient(at.x, at.y, 0, at.x, at.y, 520);
        warm.addColorStop(0, `rgba(255, 170, 70, ${0.35 * flash})`);
        warm.addColorStop(1, 'rgba(255, 170, 70, 0)');
        dl.fillStyle = warm;
        dl.fillRect(0, 0, W, H);
    }
    dl.restore();
}

function drawFrame(time) {
    const t = loopTime(time);
    const droop = logoDroopAt(t);
    const screwIn = t < POP_AT;

    ctx.drawImage(assets.board.canvas, 0, 0);
    drawPulses(ctx, assets.board.traces, t);
    drawLeds(ctx, t);
    drawCables(ctx, t);
    drawLedge(ctx);

    // Skruen står i til den spretter ut. Mot slutten setter nissen i en ny,
    // akkurat når skrutrekkeren når hullet, så loopen starter med skruen på plass.
    const freeScrewSize = screwIn ? 1 : easeInOut((t - 9.45) / 0.35);
    drawPlate(ctx, assets.logo, droop, freeScrewSize, screwIn ? -t * 2.2 : 0);

    // Nissen, med skygge på kretskortet bak seg.
    drawDoll(t, droop);
    ctx.save();
    ctx.filter = 'blur(16px) brightness(0)';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(dollLayer, 22, 12);
    ctx.restore();
    ctx.drawImage(dollLayer, 0, 0);

    // Skruen som spretter ut og faller.
    if (!screwIn) {
        const since = t - POP_AT;
        const from = freeScrewAt(0);
        const x = from.x - 140 * since;
        const y = from.y - 300 * since + 0.5 * 1500 * since * since;
        if (y < H + 30) drawScrew(ctx, x, y, 12, since * 18);
    }

    drawSparks(ctx, t, freeScrewAt(droop));

    ctx.drawImage(glass, 0, 0);

    for (const w of glitchWindows) {
        const p = progressIn(w, t);
        if (p >= 0) applyGlitch(ctx, t, assets.still, 0.6 + 0.4 * Math.sin(p * Math.PI), Math.round(t * FPS) + 1);
    }
}

async function load() {
    const params = new URLSearchParams(location.search);
    const [photo, logo, still] = await Promise.all([
        loadImage('./rampenisse.webp'),
        loadImage('/public/logo.svg'),
        loadImage(params.get('still') || '/__still.png'),
    ]);
    const doll = cutOut(photo);
    assets = { ...splitDoll(doll), logo: rasterizeLogo(logo), still, board: buildBoard() };
    glass = buildGlass();
}

window.sceneReady = load();

window.renderFrame = (i) => {
    drawFrame(i / FPS);
    return canvas.toDataURL('image/png');
};

window.play = () => {
    const start = performance.now();
    const tick = (now) => {
        drawFrame((now - start) / 1000);
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
};

window.sceneReady.then(() => {
    if (new URLSearchParams(location.search).has('play')) window.play();
    else drawFrame(0);
});
