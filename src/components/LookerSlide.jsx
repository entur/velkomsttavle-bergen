import { useEffect, useRef, useState } from 'react';

import { shouldReload } from '../looker/lookerReload';

const CHECK_MS = 10 * 1000;

/**
 * En innebygd side fra Looker Studio.
 *
 * Karusellen holder den montert (`keepMounted`) og sier fra med `active` når den
 * vises. `url` er godkjent og satt sammen av `lookerEmbedUrl`.
 *
 * `sandbox` slipper rapporten til med skript og sine egne data, men ikke med å
 * åpne vinduer eller sende tavla til en annen adresse.
 *
 * Tavla kan ikke se inn i rammen, så den vet ikke om rapporten faktisk vises.
 * Falt nettet ut mens den lastet, står nettleserens feilside der. Derfor lastes
 * den også på nytt når nettet kommer tilbake.
 */
function LookerSlide({ name, url, active, alone }) {
    // Rammen lastes på nytt ved å få en ny `key`.
    const [load, setLoad] = useState(0);
    const loadedAt = useRef(0);
    // Intervallet under lever hele tiden og leser verdiene herfra.
    const visibility = useRef({ active, alone });
    visibility.current = { active, alone };

    useEffect(() => {
        // Tiden siden siden ble åpnet, ikke klokka: den hopper når den stilles.
        loadedAt.current = performance.now();
        function reload() {
            loadedAt.current = performance.now();
            setLoad((count) => count + 1);
        }
        const timer = setInterval(() => {
            if (shouldReload({ ageMs: performance.now() - loadedAt.current, ...visibility.current })) {
                reload();
            }
        }, CHECK_MS);
        window.addEventListener('online', reload);
        return () => {
            clearInterval(timer);
            window.removeEventListener('online', reload);
        };
    }, []);

    return (
        <iframe
            key={load}
            title={name || 'Looker-side'}
            src={url}
            sandbox="allow-scripts allow-same-origin"
            tabIndex={-1}
            style={{ display: 'block', width: '100%', height: '100%', border: 0 }}
        />
    );
}

export default LookerSlide;
