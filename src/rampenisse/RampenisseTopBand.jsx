import { useEffect, useRef } from 'react';

import LoopingVideo from '../components/LoopingVideo';
import { flimmerAt } from './skjerm/tidslinje';
import './skjerm/flimmer.css';

/**
 * Toppen av tavla når rampenissen sitter fanget i skjermen. Del av
 * rampenisse-spøken; se README.md her.
 *
 * Spiller `fanget.mp4` der Entur-videoen ellers står, i samme størrelse, og
 * får resten av tavla til å flimre i takt med den: hvert bilde leses videoens
 * `currentTime`, og flimmeret fra tidslinja settes som CSS-variablene
 * `--flimmer` (0..1) og `--flimmer-dx` (px) på <html>. `flimmer.css` bruker dem
 * på alt i `.rampenisse-skjerm` unntatt toppfeltet.
 *
 * Står videoen stille eller ikke vises, er flimmeret 0, så tavla aldri blir
 * hengende halvt borte.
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
    const wrapper = useRef(null);

    useEffect(() => {
        const root = document.documentElement;
        let frame = 0;
        let last = '';
        const tick = () => {
            const video = wrapper.current ? wrapper.current.querySelector('video') : null;
            const playing = video && !video.paused && video.readyState >= 2;
            const t = playing ? video.currentTime : 0;
            const f = playing ? flimmerAt(t) : 0;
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
        <div ref={wrapper} style={{ ...SIZE, backgroundColor: '#05071a' }}>
            <LoopingVideo src="/rampenisse/fanget.mp4" style={{ ...SIZE, display: 'block', objectFit: 'cover' }} />
        </div>
    );
}

export default RampenisseTopBand;
