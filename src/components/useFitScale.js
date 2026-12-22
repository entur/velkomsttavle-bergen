import { useEffect, useLayoutEffect, useState } from 'react';

/** Hvor mye skriften kan krympe for å få plass, og hvor store stegene er. */
const MIN_FIT = 0.5;
const FIT_STEP = 0.9;

/**
 * Skalaen skriften i en slide må ganges med for at innholdet skal få plass.
 *
 * `ref` er elementet som klipper: fast høyde og `overflow: hidden`. Skalaen
 * begynner på 1 og går ned i steg til innholdet får plass, eller til `MIN_FIT`.
 * Den går aldri opp igjen. Komponenten må derfor få en ny `key` når målene
 * eller innholdet endrer seg, så tilpasningen starter på nytt.
 */
export function useFitScale(ref) {
    const [fit, setFit] = useState(1);
    const [fontsLoaded, setFontsLoaded] = useState(false);

    // Krymper skriften et steg om innholdet er høyere enn sliden. Layout-effekt,
    // så stegene tas før skjermen tegnes og ingen ser teksten hoppe.
    useLayoutEffect(() => {
        const element = ref.current;
        if (element && fit > MIN_FIT && element.scrollHeight > element.clientHeight + 1) {
            setFit(Math.max(MIN_FIT, fit * FIT_STEP));
        }
    }, [ref, fit, fontsLoaded]);

    // Når webfonten kommer etter første tilpasning, måles det én gang til.
    // Effekten må stå i komponenten som har teksten, ikke i den som måler
    // flaten: nettleseren begynner å laste en font først når tekst som bruker
    // den er lagt ut, og før det står `status` til «loaded» uten at noe er
    // lastet.
    useEffect(() => {
        const { fonts } = document;
        if (!fonts || !fonts.ready || fonts.status === 'loaded') {
            return undefined;
        }
        let mounted = true;
        fonts.ready.then(() => {
            if (mounted) {
                setFit(1);
                setFontsLoaded(true);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    return fit;
}
