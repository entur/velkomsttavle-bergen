import { Fragment, useState, useEffect, useRef } from 'react';

import ProgressBar from './ProgressBar';
import { currentIndex, initialCarouselState, progressOf, step } from './carouselState.js';

const SLIDE_DURATION = 30000; // 30 sek per slide
const TICK = 100; // ms mellom hver progress-oppdatering

/**
 * Karusell som bytter mellom flere slides på et fast intervall, med en
 * full-bredde progress-bar øverst som fylles fram til neste bytte.
 *
 * `progressOnTop` legger baren over sliden i stedet for å skyve den ned. Det
 * bruker toppfeltet: Entur-logoen skal stå på de samme pikslene enten feltet er
 * en karusell eller viser én ting, og de 6 pikslene flyttet den. Baren har
 * fortsatt flatens farge bak seg, så den synes like godt over velkomstbildet.
 *
 * Brukes både i toppfeltet (`TopField`, med `topSurface`) og i midten (`App`,
 * med `carouselSurface`). Bakgrunn og tekstfarge kommer derfor inn som
 * `palette`; komponenten slår den ikke opp selv.
 *
 * slides: Array<{ id: string, node: React.ReactNode }
 *             | { id: string, keepMounted: true, render: ({ active, alone }) => React.ReactNode }>
 *
 * Vanligvis er bare sliden som vises, montert. En slide med `keepMounted` blir
 * stående mellom visningene, skjult med `visibility` og ikke `display`, så den
 * beholder målene sine. Den får vite om den vises (`active`), og om den er den
 * eneste sliden (`alone`).
 *
 * Hvilken slide som står, og når den bytter, regnes ut i `carouselState.js`:
 * sliden følges med id, så en ny liste med de samme id-ene hvert 30. sekund
 * (fra `App`) verken bytter slide eller nullstiller nedtellinga.
 */
function Carousel({ slides, palette, progressOnTop = false }) {
    const ids = slides.map((slide) => slide.id);
    const [state, setState] = useState(() => initialCarouselState(ids));
    const stateRef = useRef(state);
    // Intervallet under lever så lenge karusellen er montert og leser id-ene
    // herfra. Med lista som avhengighet ville det startet på nytt hver gang
    // `App` regnet ut de aktive elementene, og nedtellinga med det.
    const idsRef = useRef(ids);
    idsRef.current = ids;

    useEffect(() => {
        const id = setInterval(() => {
            const next = step(stateRef.current, idsRef.current, { tick: TICK, duration: SLIDE_DURATION });
            if (next === stateRef.current) {
                return;
            }
            stateRef.current = next;
            setState(next);
        }, TICK);
        return () => clearInterval(id);
    }, []);

    // Et tomt felt er lovlig: har ingen av elementene visningstid nå, skal
    // feltet falle bort framfor at slides[index] krasjer. Vakten må stå etter
    // hooks-kallene — de må kjøre ubetinget, ellers bryter React sine regler
    // når lista går fra tom til ikke-tom.
    if (slides.length === 0) {
        return null;
    }

    // Tilstanden kan være ett tick gammel her: lista kan ha endret seg siden
    // forrige tick. Oppslaget gjør at renderingen alltid treffer en slide som
    // finnes.
    const slide = slides[currentIndex(state, ids)];
    const kept = slides.filter((candidate) => candidate.keepMounted);

    const progressBar = slides.length > 1 && (
        <ProgressBar progress={progressOf(state, ids, SLIDE_DURATION)} palette={palette} />
    );

    return (
        <div style={{ position: 'relative', flex: 1, minHeight: 0, width: '100vw', backgroundColor: palette.background, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {progressBar && progressOnTop
                ? <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', zIndex: 1 }}>{progressBar}</div>
                : progressBar}
            {/* isolation: z-index inne i sliden gjelder bare der. Ellers lå
                julelysene i velkomstbildet over baren. */}
            <div style={{ position: 'relative', isolation: 'isolate', flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {/* Nøkkelen er id-en, så hver slide får sin egen instans. Uten
                    den gjenbrukte React ErrorBoundary-en rundt forrige slide, og
                    en slide som feilet, skjulte også den neste. */}
                {!slide.keepMounted && <Fragment key={slide.id}>{slide.node}</Fragment>}
                {kept.map((candidate) => {
                    const active = candidate.id === slide.id;
                    return (
                        <div
                            key={candidate.id}
                            aria-hidden={!active}
                            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', visibility: active ? 'visible' : 'hidden' }}
                        >
                            {candidate.render({ active, alone: slides.length === 1 })}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default Carousel;
