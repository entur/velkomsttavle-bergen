import { useMemo } from 'react';

const FLAKE_COUNT = 36;

/**
 * Snø som daler over bakgrunnen i midtfeltet når tavla har juletema.
 *
 * Ren CSS-animasjon på `transform`, ikke JavaScript per bilde: Samsung-skjermen
 * har en svak prosessor og spiller allerede av video øverst. `transform` og
 * `opacity` går på GPU-en og trigger ikke layout.
 *
 * Hvert fnugg er to elementer. Det ytre er like høyt som feltet og faller fra
 * -10 % til 100 % av sin egen høyde — altså av feltets høyde, uansett hvor
 * høyt midtfeltet er på en gitt tavle. Det indre svaier sideveis. To
 * animasjoner på hvert sitt element, fordi én `transform` ikke kan ha to
 * uavhengige animasjoner, og CSS-variabler i keyframes er for nytt for Tizen.
 *
 * Fnuggene ligger bak innholdet (z-index 0) og tar ikke imot klikk.
 *
 * På mørke flater er snøen hvit. På lyse flater ville hvit snø vært usynlig,
 * så der får den tekstfargen med lav opasitet.
 */
function Snowfall({ palette }) {
    const flakes = useMemo(() => makeFlakes(FLAKE_COUNT), []);
    const color = palette.mode === 'dark' ? '#ffffff' : palette.text;
    const opacity = palette.mode === 'dark' ? 0.85 : 0.3;

    return (
        <div aria-hidden="true" className="snowfall" style={{ color }}>
            {flakes.map((flake) => (
                <div
                    key={flake.id}
                    className="snowfall__fall"
                    style={{
                        left: `${flake.left}%`,
                        animationDuration: `${flake.fall}s`,
                        animationDelay: `-${flake.delay}s`,
                    }}
                >
                    <div
                        className="snowfall__sway"
                        style={{ animationDuration: `${flake.sway}s`, opacity: opacity * flake.alpha }}
                    >
                        {flake.star
                            ? <FlakeIcon size={flake.size * 2.2} />
                            : <span className="snowfall__dot" style={{ width: flake.size, height: flake.size }} />}
                    </div>
                </div>
            ))}
        </div>
    );
}

/** Et seksarmet snøfnugg i samme strek som resten av illustrasjonene. */
export function FlakeIcon({ size }) {
    return (
        <svg width={size} height={size} viewBox="-12 -12 24 24" style={{ display: 'block' }}>
            <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none">
                {[0, 60, 120].map((angle) => (
                    <g key={angle} transform={`rotate(${angle})`}>
                        <line x1="0" y1="-10" x2="0" y2="10" />
                        <polyline points="-3,-7.5 0,-5 3,-7.5" />
                        <polyline points="-3,7.5 0,5 3,7.5" />
                    </g>
                ))}
            </g>
        </svg>
    );
}

/**
 * Tilfeldig spredning, men bare én gang per montering. Negative forsinkelser
 * gjør at feltet er fullt av snø med en gang, i stedet for at alt starter
 * øverst samtidig.
 */
function makeFlakes(count) {
    const flakes = [];
    for (let id = 0; id < count; id += 1) {
        const fall = 9 + Math.random() * 10;
        flakes.push({
            id,
            left: Math.random() * 100,
            fall,
            delay: Math.random() * fall,
            sway: 3 + Math.random() * 3,
            size: 4 + Math.random() * 6,
            alpha: 0.5 + Math.random() * 0.5,
            star: id % 4 === 0,
        });
    }
    return flakes;
}

export default Snowfall;
