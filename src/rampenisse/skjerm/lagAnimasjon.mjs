#!/usr/bin/env node
/**
 * Lager public/rampenisse/fanget.webp fra scene.html: en animert WebP som
 * looper. Del av rampenisse-spøken; se README.md i mappa over.
 *
 *   node src/rampenisse/skjerm/lagAnimasjon.mjs            lager animasjonen
 *   node src/rampenisse/skjerm/lagAnimasjon.mjs --frames D  beholder PNG-ene i D
 *   node src/rampenisse/skjerm/lagAnimasjon.mjs --serve     serverer scenen for hånd
 *
 * Hvorfor ikke video: Samsung-skjermen i Bergen (Tizen 6.5, Chromium 85)
 * sluttet rundt 7. desember 2026 å spille <video> i det hele tatt, også
 * entur.mp4 på en tom testside (videotest.html: tidsavbrudd). En animert
 * WebP tegnes av nettleseren selv og ikke av TV-ens mediaspiller.
 *
 * Trenger `ffmpeg` (stillbildet fra entur.mp4 som glitchen viser), `img2webp`
 * fra libwebp (`brew install webp`) og en hodeløs Chromium. Chromium hentes fra CHROME_HEADLESS,
 * ellers fra Playwright sin cache (`npx playwright install chromium-headless-shell`).
 * Nettleseren styres over DevTools-protokollen med Nodes innebygde WebSocket,
 * så skriptet trenger ingen pakker.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

import { FPS, LOOP_SECONDS } from './tidslinje.js';

const ROOT = new URL('../../..', import.meta.url).pathname;
const OUT = join(ROOT, 'public/rampenisse/fanget.webp');
/** Kvalitet for de tapsbaserte bildene, 0–100. Holder fila på noen få MB. */
const QUALITY = 60;
const SCENE = '/src/rampenisse/skjerm/scene.html';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };

const args = process.argv.slice(2);
const flag = (name) => {
    const i = args.indexOf(name);
    return i === -1 ? null : args[i + 1] ?? true;
};

function run(cmd, cmdArgs) {
    const result = spawnSync(cmd, cmdArgs, { stdio: ['ignore', 'inherit', 'inherit'] });
    if (result.status !== 0) throw new Error(`${cmd} feilet`);
}

/** Et stillbilde fra Entur-videoen, som glitchen viser glimt av. */
function extractStill(dir) {
    const still = join(dir, 'still.png');
    run('ffmpeg', ['-v', 'error', '-y', '-ss', '12', '-i', join(ROOT, 'public/entur.mp4'), '-frames:v', '1', still]);
    return still;
}

function serve(still) {
    const server = createServer((req, res) => {
        const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        const file = path === '/__still.png' ? still : join(ROOT, normalize(path));
        if (!file.startsWith(ROOT) && file !== still) return res.writeHead(403).end();
        if (!existsSync(file)) return res.writeHead(404).end();
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
        res.end(readFileSync(file));
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function findChrome() {
    if (process.env.CHROME_HEADLESS) return process.env.CHROME_HEADLESS;
    const cache = join(homedir(), 'Library/Caches/ms-playwright');
    const alt = join(homedir(), '.cache/ms-playwright');
    for (const base of [cache, alt]) {
        if (!existsSync(base)) continue;
        const shells = readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse();
        for (const shell of shells) {
            for (const sub of readdirSync(join(base, shell))) {
                const bin = join(base, shell, sub, 'chrome-headless-shell');
                if (existsSync(bin)) return bin;
            }
        }
    }
    throw new Error('Fant ingen hodeløs Chromium. Sett CHROME_HEADLESS, eller kjør `npx playwright install chromium-headless-shell`.');
}

/** Starter Chromium og gir tilbake en liten DevTools-klient koblet til en ny fane. */
async function openBrowser(url) {
    const chrome = spawn(findChrome(), ['--remote-debugging-port=0', '--hide-scrollbars', '--mute-audio', 'about:blank'], {
        stdio: ['ignore', 'ignore', 'pipe'],
    });
    const wsUrl = await new Promise((resolve, reject) => {
        let buffer = '';
        chrome.stderr.on('data', (chunk) => {
            buffer += chunk;
            const match = buffer.match(/DevTools listening on (ws:\/\/\S+)/);
            if (match) resolve(match[1]);
        });
        chrome.on('exit', () => reject(new Error('Chromium avsluttet før DevTools svarte')));
    });

    const ws = new WebSocket(wsUrl);
    await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
    let nextId = 1;
    const pending = new Map();
    ws.addEventListener('message', (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && pending.has(msg.id)) {
            const { resolve, reject } = pending.get(msg.id);
            pending.delete(msg.id);
            msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
        }
    });
    const send = (method, params = {}, sessionId) =>
        new Promise((resolve, reject) => {
            const id = nextId++;
            pending.set(id, { resolve, reject });
            ws.send(JSON.stringify({ id, method, params, sessionId }));
        });

    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Page.navigate', { url }, sessionId);

    const evaluate = async (expression) => {
        const { result, exceptionDetails } = await send(
            'Runtime.evaluate',
            { expression, awaitPromise: true, returnByValue: true },
            sessionId,
        );
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
    };

    const close = () => {
        ws.close();
        chrome.kill();
    };
    return { evaluate, close };
}

async function waitForScene(evaluate) {
    for (let i = 0; i < 100; i++) {
        const ready = await evaluate('typeof window.sceneReady !== "undefined"').catch(() => false);
        if (ready) return evaluate('window.sceneReady.then(() => true)');
        await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('Scenen ble aldri klar');
}

async function main() {
    const work = mkdtempSync(join(tmpdir(), 'rampenisse-'));
    const still = extractStill(work);
    const server = await serve(still);
    const base = `http://127.0.0.1:${server.address().port}`;

    if (flag('--serve')) {
        console.log(`Scenen: ${base}${SCENE}?play`);
        return;
    }

    const framesDir = typeof flag('--frames') === 'string' ? flag('--frames') : join(work, 'frames');
    mkdirSync(framesDir, { recursive: true });

    const browser = await openBrowser(`${base}${SCENE}`);
    try {
        await waitForScene(browser.evaluate);
        const total = LOOP_SECONDS * FPS;
        for (let i = 0; i < total; i++) {
            const dataUrl = await browser.evaluate(`window.renderFrame(${i})`);
            writeFileSync(join(framesDir, `${String(i).padStart(4, '0')}.png`), Buffer.from(dataUrl.split(',')[1], 'base64'));
            if (i % 25 === 0) process.stdout.write(`\rbilde ${i}/${total}`);
        }
        process.stdout.write(`\rbilde ${total}/${total}\n`);
    } finally {
        browser.close();
        server.close();
    }

    mkdirSync(join(ROOT, 'public/rampenisse'), { recursive: true });
    const frames = readdirSync(framesDir).filter((f) => f.endsWith('.png')).sort().map((f) => join(framesDir, f));
    run('img2webp', [
        '-loop', '0', // for alltid
        '-lossy', '-q', String(QUALITY), '-m', '6',
        '-d', String(Math.round(1000 / FPS)),
        ...frames,
        '-o', OUT,
    ]);
    if (!flag('--frames')) rmSync(work, { recursive: true, force: true });
    console.log(`Laget ${OUT}`);
}

main().catch((error) => {
    console.error(error.message);
    process.exit(1);
});
