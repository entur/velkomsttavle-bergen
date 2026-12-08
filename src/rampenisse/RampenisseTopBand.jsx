import { useEffect, useRef } from 'react';

import { flimmerAt } from './skjerm/tidslinje';
import './skjerm/flimmer.css';

/**
 * Toppen av tavla når rampenissen sitter fanget i skjermen. Del av
 * rampenisse-spøken; se README.md her.
 *
 * Viser `fanget.webp`, en animert WebP som looper, der Entur-videoen ellers
 * står. Ikke en video: Samsung-skjermen i Bergen sluttet i desember 2026 å
 * spille video i det hele tatt, mens bilder tegnes av nettleseren selv.
 * Animasjonen er laget for toppfeltet på høykant (1080×768) og vises med
 * `contain`, så den aldri beskjæres på en liggende skjerm.
 *
 * Resten av tavla flimrer i takt: et bilde har ingen `currentTime`, så tida
 * regnes fra bildet er lastet, og flimmeret fra tidslinja settes som
 * CSS-variablene `--flimmer` (0..1) og `--flimmer-dx` (px) på <html>.
 * `flimmer.css` bruker dem på alt i `.rampenisse-skjerm` unntatt toppfeltet.
 * Før bildet er lastet er flimmeret 0.
 */
const SIZE = { width: '100vw', height: '40vh' };

/** Flimmeret rundes av, så stilen bare skrives når det faktisk endrer seg. */
const STEP = 0.05;

function setFlimmer(root, f, t) {
    const level = Math.round(f / STEP) * STEP;
    // Rykk sidelengs bare når det gnistrer eller glitcher, aldri mer enn 6 px.
    const dx = level >= 0.25 ? Math.round(Math.sin(t * 97) * 6 * level) : 0;
    root.style.setProperty('--flimmer', level.toFixed(2));
    root.style.setProperty('--flimmer-dx', `${dx}px`);
}

function RampenisseTopBand() {
    const startedAt = useRef(null);

    useEffect(() => {
        const root = document.documentElement;
        let frame = 0;
        let last = '';
        const tick = () => {
            const running = startedAt.current !== null;
            const t = running ? (performance.now() - startedAt.current) / 1000 : 0;
            const f = running ? flimmerAt(t) : 0;
            const key = `${Math.round(f / STEP)}:${f >= 0.25 ? Math.round(t * 25) : 0}`;
            if (key !== last) {
                setFlimmer(root, f, t);
                last = key;
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            root.style.removeProperty('--flimmer');
            root.style.removeProperty('--flimmer-dx');
        };
    }, []);

    return (
        <div style={{ ...SIZE, backgroundColor: '#05071a' }}>
            <img
                src="/rampenisse/fanget.webp"
                alt=""
                onLoad={() => { startedAt.current = performance.now(); }}
                style={{ ...SIZE, display: 'block', objectFit: 'contain' }}
            />
        </div>
    );
}

export default RampenisseTopBand;
