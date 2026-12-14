import { useMemo } from 'react';

/**
 * Det som daler over velkomstbildet: snø om vinteren og regn om høsten — det
 * er tross alt Bergen. Om våren og sommeren daler ingenting; da driver skyene
 * (`Clouds` i WelcomeScene.jsx).
 *
 * Ren CSS-animasjon på `transform`, ikke JavaScript per bilde: Samsung-skjermen
 * har en svak prosessor. `transform` og `opacity` går på GPU-en og trigger ikke
 * layout.
 *
 * Hvert fnugg er to elementer i hverandre. Det ytre er like høyt som feltet
 * og faller fra -10 % til 100 % av sin egen høyde — altså av feltets høyde,
 * uansett hvor høyt feltet er. Det indre svaier sideveis. Én animasjon per
 * element, fordi én `transform` ikke kan ha flere uavhengige animasjoner, og
 * den individuelle egenskapen `translate` kom først i Chromium 104 — skjermen
 * har 85.
 *
 * Fnuggene ligger bak innholdet (z-index 0) og tar ikke imot klikk.
 *
 * Hvit snø ville vært usynlig på lyse flater, så der får den tekstfargen med
 * lav opasitet.
 */
export const FALLING_BY_SEASON = {
    winter: 'snow',
    autumn: 'rain',
};

/** Hvor tregt hver sort faller, i sekunder for hele feltet: [minst, spredning]. */
const FALL_SECONDS = { snow: [9, 10], rain: [1.6, 1.2] };

function Falling({ kind = 'snow', palette, count = 36 }) {
    const flakes = useMemo(() => makeFlakes(kind, count), [kind, count]);
    const dark = palette.mode === 'dark';
    const color = dark ? '#ffffff' : palette.text;
    const opacity = dark ? 0.85 : 0.3;

    return (
        <div aria-hidden="true" className="falling" style={{ color }}>
            {flakes.map((flake) => (
                <div
                    key={flake.id}
                    className="falling__fall"
                    style={{
                        left: `${flake.left}%`,
                        animationDuration: `${flake.fall}s`,
                        animationDelay: `-${flake.delay}s`,
                    }}
                >
                    <div
                        className={kind === 'rain' ? undefined : 'falling__sway'}
                        style={{ animationDuration: `${flake.sway}s`, opacity: opacity * flake.alpha }}
                    >
                        <Flake kind={kind} flake={flake} />
                    </div>
                </div>
            ))}
        </div>
    );
}

function Flake({ kind, flake }) {
    if (kind === 'rain') {
        return <RainIcon size={flake.size * 3} />;
    }
    return flake.star
        ? <FlakeIcon size={flake.size * 2.2} />
        : <span className="falling__dot" style={{ width: flake.size, height: flake.size }} />;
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

/** En regndråpe: en kort, skrå strek i Linje sin lavendel. */
function RainIcon({ size }) {
    return (
        <svg width={size} height={size} viewBox="-12 -12 24 24" style={{ display: 'block' }}>
            <line x1="1.5" y1="-9" x2="-1.5" y2="9" stroke="#aeb7e2" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
    );
}

/**
 * Tilfeldig spredning, men bare én gang per montering. Negative forsinkelser
 * gjør at feltet er fullt med en gang, i stedet for at alt starter øverst
 * samtidig.
 */
function makeFlakes(kind, count) {
    const [minFall, spread] = FALL_SECONDS[kind] ?? FALL_SECONDS.snow;
    const flakes = [];
    for (let id = 0; id < count; id += 1) {
        const fall = minFall + Math.random() * spread;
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

export default Falling;
