import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Heading1, LeadParagraph } from '@entur/typography';

import { illustrationSrc } from '../illustrations/illustrations';
import SlideSurface from './SlideSurface';

/**
 * En side med tittel, tekst og eventuelt en illustrasjon fra Linje, på flaten
 * til feltet den står i. Kan stå både i toppen og i midten.
 *
 * Flaten og målingen ligger i `SlideSurface`. Det er feltet, ikke skjermen, som
 * avgjør om illustrasjonen står over teksten eller til venstre for den.
 *
 * Skriften regnes ut fra den korteste siden av hele flaten, slik julekalenderen
 * gjør med rutene sine: den samme sliden skal kunne leses fra andre siden av
 * rommet i et toppfelt på 42vh og i en midtkarusell, på høykant og liggende.
 * Den regnes ikke av plassen under logoen og varslene. Ellers ville de gjort
 * all tekst mindre, også når det er god plass. Illustrasjonen og luften rundt
 * regnes av plassen som er igjen. Målt på høykant 1080×1920: i toppfeltet på
 * 42vh, med logo og ett varsel, blir tittelen rundt 55 piksler og teksten
 * rundt 36, mot 28 i avgangslista og 56 for temperaturen i værvisningen.
 *
 * En full side (60 tegn tittel, 280 tegn tekst og en illustrasjon) får ikke
 * plass i den størrelsen i et felt på 42vh. Da krymper skriften i steg til den
 * får det, ned til halvparten (`MIN_FIT`). Målt med logo og ett varsel: teksten
 * blir 29 piksler, og alt er synlig. Under halvparten klippes den nederst, som
 * resten av tavla: innholdet sentreres med `margin: auto`, ikke med
 * `justify-content: center`. Auto-marger blir null når innholdet er for høyt,
 * så det renner over bare nedover. Med `center` renner det over i begge ender,
 * og toppen av tittelen klippes. (`safe center` er for nytt for Chromium 85.)
 *
 * Tilpasningen måles med skriften som er lastet da. Kommer webfonten senere,
 * blir teksten bredere og kan bli klippet, og kiosken laster seg aldri på
 * nytt. Derfor tilpasses det én gang til når `document.fonts.ready` er løst
 * (Chromium 35+), men bare når fontene ikke er lastet fra før.
 *
 * `above` er det som skal stå øverst på flaten, over teksten: logoen og
 * varslene, når sliden står i toppfeltet. I midten er den tom.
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
    const src = illustration ? illustrationSrc(illustration, palette.mode) : null;

    return (
        <SlideSurface palette={palette} above={above}>
            {({ box, surface }) => (
                // Nøkkelen starter tilpasningen på nytt når feltet eller
                // teksten endrer seg, og ikke ellers.
                <Content
                    key={`${box.width}x${box.height}|${surface.width}x${surface.height}|${title}|${body}|${src}`}
                    title={title}
                    body={body}
                    src={src}
                    palette={palette}
                    box={box}
                    surface={surface}
                />
            )}
        </SlideSurface>
    );
}

function Content({ title, body, src, palette, box, surface }) {
    const contentRef = useRef(null);
    const [fit, setFit] = useState(1);
    const [fontsLoaded, setFontsLoaded] = useState(false);

    // Krymper skriften et steg om innholdet er høyere enn sliden. Layout-effekt,
    // så stegene tas før skjermen tegnes og ingen ser teksten hoppe.
    useLayoutEffect(() => {
        const element = contentRef.current;
        if (element && fit > MIN_FIT && element.scrollHeight > element.clientHeight + 1) {
            setFit(Math.max(MIN_FIT, fit * FIT_STEP));
        }
    }, [fit, fontsLoaded]);

    // Når webfonten kommer etter første tilpasning, måles det én gang til.
    // Effekten står her og ikke i TextSlide: nettleseren begynner å laste en
    // font først når tekst som bruker den er lagt ut, og før det står
    // `status` til «loaded» uten at noe er lastet.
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

    const unit = Math.min(surface.width, surface.height);
    const titlePx = Math.round(fit * clamp(unit * TITLE_SCALE, MIN_TITLE_PX, MAX_TITLE_PX));
    const bodyPx = Math.round(fit * clamp(unit * BODY_SCALE, MIN_BODY_PX, MAX_BODY_PX));
    const padding = Math.round(Math.min(box.width, box.height) * PADDING_SCALE);
    // Høyere enn bred: illustrasjonen over teksten. Ellers til venstre.
    const stacked = box.height > box.width;
    const illustrationPx = Math.round(stacked
        ? Math.min(box.width * 0.6, box.height * 0.3)
        : Math.min(box.width * 0.3, box.height * 0.8));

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
