import { useLayoutEffect, useRef, useState } from 'react';
import { Contrast } from '@entur/layout';

import ErrorBoundary from './ErrorBoundary';

/**
 * Flaten en slide står på, målt, så innholdet kan regne ut størrelsene sine.
 *
 * `above` er noe som skal stå øverst på flaten, over innholdet: logoen og
 * varslene, når sliden står i toppfeltet. Flaten og `Contrast` er da én og
 * samme wrapper for begge.
 *
 * `children` er en funksjon som får to mål i piksler:
 *
 * - `box`: plassen under `above`. Det er den innholdet må få plass i.
 * - `surface`: hele flaten. Den blir aldri mindre når et varsel kommer (toppfeltet
 *   vokser fra det andre varselet, se `topFieldHeight`), så skriften kan regnes
 *   av den uten å bli mindre av det som står over.
 *
 * Målingen er en ResizeObserver (Chromium 64+), ikke
 * `matchMedia('(orientation: portrait)')`. Den spørringen måler hele skjermen,
 * og på høykant er toppfeltet likevel bredere enn det er høyt.
 */
function SlideSurface({ palette, above = null, children }) {
    const surfaceRef = useRef(null);
    const boxRef = useRef(null);
    const [sizes, setSizes] = useState(null);

    // Layout-effekt, ikke vanlig effekt: første måling skjer før skjermen
    // tegnes, så sliden aldri vises et øyeblikk uten innhold.
    useLayoutEffect(() => {
        const measure = () => {
            const next = { box: sizeOf(boxRef.current), surface: sizeOf(surfaceRef.current) };
            setSizes((previous) => (
                previous && sameSize(previous.box, next.box) && sameSize(previous.surface, next.surface) ? previous : next
            ));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(surfaceRef.current);
        observer.observe(boxRef.current);
        return () => observer.disconnect();
    }, []);

    // Den mørke varianten av Entur-komponentene følger `Contrast`. Bakgrunnen
    // settes likevel her, så den er feltets flate og ikke Contrast sin egen.
    const Surface = palette.mode === 'dark' ? Contrast : 'div';

    return (
        <Surface
            ref={surfaceRef}
            style={{
                width: '100%',
                height: '100%',
                boxSizing: 'border-box',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: palette.background,
                color: palette.text,
            }}
        >
            {above && <div style={{ flex: '0 0 auto' }}>{above}</div>}
            <div ref={boxRef} style={{ flex: 1, minHeight: 0, width: '100%', overflow: 'hidden' }}>
                {sizes && sizes.box.width > 0 && sizes.box.height > 0 && (
                    // Grensen står rundt innholdet, ikke rundt hele flaten, så
                    // en feil her ikke tar med seg logoen og varslene i `above`.
                    <ErrorBoundary>
                        <Measured render={children} box={sizes.box} surface={sizes.surface} />
                    </ErrorBoundary>
                )}
            </div>
        </Surface>
    );
}

/** En egen komponent, så et kast i selve funksjonen også havner i grensen over. */
function Measured({ render, box, surface }) {
    return render({ box, surface });
}

function sizeOf(element) {
    return { width: element.clientWidth, height: element.clientHeight };
}

function sameSize(a, b) {
    return a.width === b.width && a.height === b.height;
}

export default SlideSurface;
