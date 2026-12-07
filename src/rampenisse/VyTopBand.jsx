/**
 * Toppen av tavla i Vy-drakt: «entur» satt i Vy Display, der intro-videoen
 * eller Entur-logoen ellers står. Del av rampenisse-spøken; se README.md.
 *
 * Tekst, ikke et bilde: en SVG i <img> kan ikke laste webfonter.
 * Samme størrelse som TopBand, så resten av layouten ikke flytter seg.
 */
function VyTopBand({ palette }) {
    return (
        <div
            style={{
                width: '100vw',
                height: '40vh',
                backgroundColor: palette.background,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <span
                className="vy-ordmerke"
                style={{ color: palette.text, fontSize: '22vh', lineHeight: 1, letterSpacing: '-0.02em' }}
            >
                entur
            </span>
        </div>
    );
}

export default VyTopBand;
