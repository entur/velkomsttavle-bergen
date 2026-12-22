import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Contrast } from '@entur/layout';
import { Heading1, LeadParagraph } from '@entur/typography';

import { illustrationSrc } from '../illustrations/illustrations';
import ErrorBoundary from './ErrorBoundary';

/**
 * En side med tittel, tekst og eventuelt en illustrasjon fra Linje, på flaten
 * til feltet den står i. Kan stå både i toppen og i midten.
 *
 * Sliden måles med ResizeObserver (Chromium 64+), ikke med
 * `matchMedia('(orientation: portrait)')`. Den spørringen måler hele skjermen,
 * og på høykant er toppfeltet likevel bredere enn det er høyt. Det er feltet
 * som avgjør om illustrasjonen står over teksten eller til venstre for den.
 *
 * Skriften regnes ut fra den korteste siden av sliden, slik julekalenderen
 * gjør med rutene sine: den samme sliden skal kunne leses fra andre siden av
 * rommet i et toppfelt på 42vh og i en midtkarusell, på høykant og liggende.
 * Målt på høykant 1080×1920: i toppfeltet med ett varsel over blir tittelen
 * rundt 45 piksler og teksten rundt 30, mot 28 i avgangslista og 56 for
 * temperaturen i værvisningen.
 *
 * En full side (60 tegn tittel, 280 tegn tekst og en illustrasjon) får ikke
 * plass i den størrelsen i et felt på 42vh. Da krymper skriften i steg til den
 * får det, ned til halvparten (`MIN_FIT`). Under det klippes den nederst, som
 * resten av tavla: innholdet sentreres med `margin: auto`, ikke med
 * `justify-content: center`. Auto-marger blir null når innholdet er for høyt,
 * så det renner over bare nedover. Med `center` renner det over i begge ender,
 * og toppen av tittelen klippes. (`safe center` er for nytt for Chromium 85.)
 *
 * Tilpasningen måles med skriften som er lastet da. Kommer webfonten senere,
 * blir teksten bredere og kan bli klippet, og kiosken laster seg aldri på
 * nytt. Derfor tilpasses det én gang til når `document.fonts.ready` er løst
 * (Chromium 35+).
 *
 * `above` er noe som skal stå øverst på flaten, over den målte sliden:
 * varslene, når sliden står i toppfeltet. Flaten og `Contrast` er da én og
 * samme wrapper for begge.
 */
const TITLE_SCALE = 0.068;
const BODY_SCALE = 0.045;
const PADDING_SCALE = 0.06;
const MIN_TITLE_PX = 24;
const MIN_BODY_PX = 16;
const MAX_TITLE_PX = 72;
const MAX_BODY_PX = 40;
/** Hvor mye skriften kan krympe for å få plass, og hvor store stegene er. */
const MIN_FIT = 0.5;
const FIT_STEP = 0.9;

function TextSlide({ title, body, illustration, palette, above = null }) {
    const boxRef = useRef(null);
    const [size, setSize] = useState(null);
    // Øker når webfontene er lastet, og starter tilpasningen på nytt.
    const [fontsLoaded, setFontsLoaded] = useState(0);

    useEffect(() => {
        const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
        if (!fonts || !fonts.ready || typeof fonts.ready.then !== 'function') {
            return undefined;
        }
        let mounted = true;
        fonts.ready.then(() => {
            if (mounted) {
                setFontsLoaded((count) => count + 1);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    // Layout-effekt, ikke vanlig effekt: første måling skjer før skjermen
    // tegnes, så sliden aldri vises et øyeblikk uten innhold eller med
    // illustrasjonen på feil side.
    useLayoutEffect(() => {
        const element = boxRef.current;
        if (!element) {
            return undefined;
        }
        const measure = () => {
            const width = element.clientWidth;
            const height = element.clientHeight;
            setSize((previous) => (
                previous && previous.width === width && previous.height === height ? previous : { width, height }
            ));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    // Den mørke varianten av Entur-komponentene følger `Contrast`. Bakgrunnen
    // settes likevel her, så den er feltets flate og ikke Contrast sin egen.
    const Surface = palette.mode === 'dark' ? Contrast : 'div';
    const src = illustration ? illustrationSrc(illustration, palette.mode) : null;

    return (
        <Surface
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
                {size && size.width > 0 && size.height > 0 && (
                    // Nøkkelen starter tilpasningen på nytt når feltet eller
                    // teksten endrer seg, eller webfontene er lastet, og
                    // ikke ellers.
                    // Grensen står rundt innholdet, ikke rundt hele flaten, så
                    // en feil her ikke tar med seg varslene i `above`.
                    <ErrorBoundary>
                        <Content
                            key={`${size.width}x${size.height}|${title}|${body}|${src}|${fontsLoaded}`}
                            title={title}
                            body={body}
                            src={src}
                            palette={palette}
                            size={size}
                        />
                    </ErrorBoundary>
                )}
            </div>
        </Surface>
    );
}

function Content({ title, body, src, palette, size }) {
    const contentRef = useRef(null);
    const [fit, setFit] = useState(1);

    // Krymper skriften et steg om innholdet er høyere enn sliden. Layout-effekt,
    // så stegene tas før skjermen tegnes og ingen ser teksten hoppe.
    useLayoutEffect(() => {
        const element = contentRef.current;
        if (element && fit > MIN_FIT && element.scrollHeight > element.clientHeight + 1) {
            setFit(Math.max(MIN_FIT, fit * FIT_STEP));
        }
    }, [fit]);

    const unit = Math.min(size.width, size.height);
    const titlePx = Math.round(fit * clamp(unit * TITLE_SCALE, MIN_TITLE_PX, MAX_TITLE_PX));
    const bodyPx = Math.round(fit * clamp(unit * BODY_SCALE, MIN_BODY_PX, MAX_BODY_PX));
    const padding = Math.round(unit * PADDING_SCALE);
    // Høyere enn bred: illustrasjonen over teksten. Ellers til venstre.
    const stacked = size.height > size.width;
    const illustrationPx = Math.round(stacked
        ? Math.min(size.width * 0.6, size.height * 0.3)
        : Math.min(size.width * 0.3, size.height * 0.8));

    return (
        <div ref={contentRef} style={{
            width: '100%',
            height: '100%',
            boxSizing: 'border-box',
            overflow: 'hidden',
            padding: `${padding}px`,
            display: 'flex',
        }}>
            {/* margin: auto sentrerer, men lar innhold som er for høyt renne
                over bare nedover. Se kommentaren øverst. */}
            <div style={{
                margin: 'auto',
                minWidth: 0,
                maxWidth: '100%',
                display: 'flex',
                flexDirection: stacked ? 'column' : 'row',
                alignItems: 'center',
                gap: `${padding}px`,
            }}>
                {src && (
                    // Dekorativ illustrasjon: tom alt. Teksten bærer budskapet.
                    <img
                        src={src}
                        alt=""
                        style={{ width: `${illustrationPx}px`, height: `${illustrationPx}px`, objectFit: 'contain', flex: '0 0 auto', display: 'block' }}
                    />
                )}
                <div style={{ minWidth: 0, textAlign: stacked || !src ? 'center' : 'left' }}>
                    <Heading1 margin="none" style={{ color: palette.text, fontSize: `${titlePx}px`, lineHeight: 1.2, overflowWrap: 'break-word' }}>
                        {title}
                    </Heading1>
                    {body && (
                        <LeadParagraph
                            margin="none"
                            style={{
                                color: palette.text,
                                fontSize: `${bodyPx}px`,
                                lineHeight: 1.4,
                                marginTop: `${Math.round(titlePx * 0.5)}px`,
                                overflowWrap: 'break-word',
                                whiteSpace: 'pre-line',
                            }}
                        >
                            {body}
                        </LeadParagraph>
                    )}
                </div>
            </div>
        </div>
    );
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

export default TextSlide;
