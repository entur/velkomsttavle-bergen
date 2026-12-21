import { useEffect, useMemo, useState } from 'react';

import { subscribeToBoardAlerts } from './alertsRepository';
import { selectVisibleAlerts } from './alertSchedule';
import { networkNow } from '../time/networkClock';

/** Hvor ofte vi sjekker om et tidsvindu har åpnet eller lukket seg. */
const REEVALUATE_MS = 30 * 1000;

/**
 * Varslene som skal stå på tavla nå, alvorligste og nyeste først.
 *
 * Live-abonnement, ikke polling: en melding lagt inn i admin er på skjermen i
 * resepsjonen innen sekunder, uten reload. Tidsvinduet reevalueres hvert 30.
 * sekund, som er presist nok for en melding som skal vises «fra 08:00» og
 * koster ingen nettverkskall.
 *
 * Lå tidligere inne i `AlertBanner`. Nå kan toppfeltet være en karusell, og
 * banneret rendres på ulike steder alt etter hvilken slide som vises. Holdes
 * abonnementet her og kalles én gang fra `TopField`, kobles det ikke til på
 * nytt hver gang sliden bytter.
 */
export function useBoardAlerts(boardId) {
    const [alerts, setAlerts] = useState([]);
    const [now, setNow] = useState(() => networkNow());

    useEffect(() => {
        const failed = (error) => {
            console.error('Kunne ikke hente varsler', error);
            setAlerts([]);
        };
        // Et kast her ville ikke blitt fanget av noen ErrorBoundary: `TopField`
        // står ikke inni en, og det gjør ikke `App` heller. Da ville hele tavla
        // blitt hvit, ikke bare varslene borte. Kastet behandles derfor som en
        // feil fra abonnementet.
        try {
            return subscribeToBoardAlerts(boardId, setAlerts, failed);
        } catch (error) {
            failed(error);
            return undefined;
        }
    }, [boardId]);

    useEffect(() => {
        const interval = setInterval(() => setNow(networkNow()), REEVALUATE_MS);
        return () => clearInterval(interval);
    }, []);

    // Samme liste-objekt til noe faktisk endrer seg, så banneret ikke tegnes om
    // hver gang karusellen rundt det gjør det.
    return useMemo(() => selectVisibleAlerts(alerts, now), [alerts, now]);
}
