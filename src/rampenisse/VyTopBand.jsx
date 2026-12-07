import { BAND_VIEWBOX, bandStripes } from './vyBand';

/**
 * Toppen av tavla i Vy-drakt, der intro-videoen eller Entur-logoen ellers
 * står. Del av rampenisse-spøken; se README.md.
 *
 * Oppsettet er Entur-logoen sitt: «en» oppe, streken under, og «tur» nede med
 * bunnen på linje med streken. Bokstavene er Vy Display. Streken er tegnet
 * etter Vy sitt grafiske element: et bånd som kommer tynt inn fra venstre
 * kant av skjermen, bølger, og ender bredt under «en». Se `vyBand.js`.
 *
 * Tekst, ikke et bilde: en SVG i <img> kan ikke laste webfonter.
 * Samme størrelse som TopBand, så resten av layouten ikke flytter seg.
 */
const FONT_SIZE = '26vh';
const BAND_HEIGHT = '13vh';
const BAND_GAP = '0vh';

/** Hvor langt til venstre for «en» båndet starter. Resten klippes av skjermkanten. */
const BAND_REACH = '40vw';

const STRIPES = bandStripes();

function toneColor(tone, palette) {
    if (tone === 'green') return palette.accent;
    if (tone === 'dark') return palette.text;
    return '#FFFFFF';
}

function VyTopBand({ palette }) {
    const word = { color: palette.text, fontSize: FONT_SIZE, lineHeight: 0.8, letterSpacing: '-0.02em' };
    return (
        <div
            style={{
                width: '100vw',
                height: '40vh',
                backgroundColor: palette.background,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <div style={{ position: 'relative', paddingBottom: `calc(${BAND_HEIGHT} + ${BAND_GAP})` }}>
                    <span className="vy-ordmerke" style={{ ...word, display: 'block' }}>en</span>
                    <svg
                        viewBox={BAND_VIEWBOX}
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        style={{
                            position: 'absolute',
                            right: 0,
                            bottom: 0,
                            width: `calc(100% + ${BAND_REACH})`,
                            height: BAND_HEIGHT,
                        }}
                    >
                        {STRIPES.map((stripe, index) => (
                            <polygon key={index} points={stripe.points} fill={toneColor(stripe.tone, palette)} />
                        ))}
                    </svg>
                </div>
                <span className="vy-ordmerke" style={{ ...word, marginLeft: '1vh', marginBottom: '-1.2vh' }}>tur</span>
            </div>
        </div>
    );
}

export default VyTopBand;
