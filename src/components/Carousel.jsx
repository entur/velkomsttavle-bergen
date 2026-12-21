import { Fragment, useState, useEffect, useRef } from 'react';

import ProgressBar from './ProgressBar';
import { advance } from './rotation.mjs';

const SLIDE_DURATION = 30000; // 30 sek per slide
const TICK = 100; // ms mellom hver progress-oppdatering

/**
 * Karusell som bytter mellom flere slides på et fast intervall, med en
 * full-bredde progress-bar øverst som fylles fram til neste bytte.
 *
 * Brukes både i toppfeltet (`TopField`, med `topSurface`) og i midten (`App`,
 * med `carouselSurface`). Bakgrunn og tekstfarge kommer derfor inn som
 * `palette`; komponenten slår den ikke opp selv.
 *
 * slides: Array<{ id: string, node: React.ReactNode }>
 *
 * Sliden som vises, følges med id, ikke bare med plass i lista. `App` regner ut
 * de aktive elementene hvert 30. sekund og gir da en ny liste hver gang. Er
 * id-ene de samme, skal hverken sliden eller nedtellinga merke noe. Faller
 * sliden som vises bort (visningstiden er ute, eller noen fjernet den i
 * admin), går karusellen videre til den som sto etter den.
 */
function Carousel({ slides, palette }) {
    const [state, setState] = useState(() => ({
        elapsed: 0,
        index: 0,
        id: slides.length > 0 ? slides[0].id : null,
    }));
    const stateRef = useRef(state);
    // Intervallet under lever så lenge karusellen er montert og leser lista
    // herfra. Med lista som avhengighet ville det startet på nytt hver gang
    // `App` regnet ut de aktive elementene, og nedtellinga med det.
    const slidesRef = useRef(slides);
    slidesRef.current = slides;

    useEffect(() => {
        const id = setInterval(() => {
            const list = slidesRef.current;
            const current = stateRef.current;
            if (list.length === 0) {
                return;
            }
            const index = currentIndex(list, current);
            let next;
            if (list[index].id !== current.id) {
                // Sliden som ble vist, finnes ikke lenger. Den som har tatt
                // plassen, får en hel visning fra start.
                next = { elapsed: 0, index, id: list[index].id };
            } else {
                const advanced = advance({ elapsed: current.elapsed, index }, {
                    tick: TICK,
                    duration: SLIDE_DURATION,
                    count: list.length,
                });
                next = { ...advanced, id: list[advanced.index].id };
            }
            // `advance` fryser tilstanden (count <= 1) ved å gi en FERSK
            // { elapsed: 0, index: 0 } hvert kall — aldri det samme objektet
            // tilbake. Uten denne sjekken ville setState kjørt 10 ganger i
            // sekundet i evigheten på en tavle med bare én slide.
            if (next.elapsed === current.elapsed && next.index === current.index && next.id === current.id) {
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
    const index = currentIndex(slides, state);
    const slide = slides[index];
    const progress = slide.id === state.id ? state.elapsed / SLIDE_DURATION : 0;

    return (
        <div style={{ flex: 1, minHeight: 0, width: '100vw', backgroundColor: palette.background, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {slides.length > 1 && (
                <ProgressBar progress={progress} palette={palette} />
            )}
            <div style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {/* Nøkkelen er id-en, så hver slide får sin egen instans. Uten
                    den gjenbrukte React ErrorBoundary-en rundt forrige slide, og
                    en slide som feilet, skjulte også den neste. */}
                <Fragment key={slide.id}>{slide.node}</Fragment>
            </div>
        </div>
    );
}

/**
 * Plassen i lista til sliden som vises. Finnes ikke id-en lenger, er det den
 * som nå står på samme plass — altså den som kom etter — eller den første,
 * om det var den siste som falt bort.
 */
function currentIndex(slides, state) {
    for (let i = 0; i < slides.length; i += 1) {
        if (slides[i].id === state.id) {
            return i;
        }
    }
    return state.index < slides.length ? state.index : 0;
}

export default Carousel;
