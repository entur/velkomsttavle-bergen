import { useEffect, useRef, useState } from 'react';

import { isOnline, shouldReload } from '../looker/lookerReload';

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
 * den på nytt når nettet kommer tilbake, og aldri mens nettet er borte.
 */
function LookerSlide({ name, url, active, alone }) {
    // Rammen lastes på nytt ved å få en ny `key`.
    const [load, setLoad] = useState(0);
    // Tiden siden siden ble åpnet, ikke klokka: den hopper når den stilles.
    const loadedAt = useRef(performance.now());
    const wasActive = useRef(active);
    // Nettet kom tilbake, men rammen er ikke lastet på nytt ennå.
    const recovering = useRef(false);
    const checking = useRef(false);
    const mounted = useRef(false);

    async function reloadIfOnline() {
        if (checking.current) {
            return;
        }
        checking.current = true;
        const online = await isOnline();
        checking.current = false;
        if (online && mounted.current) {
            recovering.current = false;
            loadedAt.current = performance.now();
            setLoad((count) => count + 1);
        }
    }

    useEffect(() => {
        mounted.current = true;
        function recover() {
            recovering.current = true;
            reloadIfOnline();
        }
        window.addEventListener('online', recover);
        return () => {
            mounted.current = false;
            window.removeEventListener('online', recover);
        };
    }, []);

    useEffect(() => {
        const justHidden = wasActive.current && !active;
        wasActive.current = active;
        function check(hiddenNow) {
            const ageMs = performance.now() - loadedAt.current;
            if (recovering.current || shouldReload({ ageMs, justHidden: hiddenNow, alone })) {
                reloadIfOnline();
            }
        }
        check(justHidden);
        const timer = setInterval(() => check(false), CHECK_MS);
        return () => clearInterval(timer);
    }, [active, alone]);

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
