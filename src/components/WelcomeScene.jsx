import { Contrast } from '@entur/layout';
import { Heading2, LeadParagraph } from '@entur/typography';

import { landscapeOf } from '../boards/season';
import ErrorBoundary from './ErrorBoundary';
import Falling, { FALLING_BY_SEASON } from './Falling';
import OpeningHours from './OpeningHours';
import TopLogo from './TopLogo';
import { LOGO_AREA } from './topLogoSize';

/**
 * Logoen og velkomstmeldingen som ett bilde: én himmel fra toppen av skjermen
 * og ned til bakken, med Entur-logoen øverst, varsler og velkomstmeldingen
 * under, og dyr fra Linje som står i landskapet nederst. Snø og regn faller
 * over hele bildet; om våren og sommeren driver skyer over himmelen i stedet. Her sto tidligere intro-videoen og midtfeltet som to felt;
 * Samsung-skjermen i Bergen sluttet i desember 2026 å spille video.
 *
 * Bildet følger årstiden (`landscapeOf` i `src/boards/season.js`):
 *
 * - vinter: snødekte fjell, snø og en isbjørn
 * - jul (desember): julelys over toppen, en julestjerne som henger, og en
 *   snømann med sitt eget lille juletre
 * - vår: grønne fjell med snø på toppen, bjørker og blomster, skyer som
 *   driver, og en elg
 * - sommer: en sol, noen få skyer som driver, en fjord med en seilbåt, og en
 *   hund med en ball på enga
 * - høst: et tre i høstfarger, tåke, en rød hytte, dammer og blader på
 *   bakken, regn og et pinnsvin
 *
 * Den eneste bevegelsen er snøen, regnet, skyene og gløden i pærene og
 * stjernene.
 * Skjermen kan ikke trykkes på, så her er ingen trykke-effekter.
 *
 * Bildet har sin egen mørke himmel, så logoen er alltid den hvite og korale og
 * teksten hvit. Logoen er `TopLogo`, den samme og på samme plass som på de
 * andre slidene i toppfeltet, uansett om bildet er i full størrelse eller
 * kompakt. `topSurface` gjelder de andre slidene (se TopField.jsx), ikke
 * bildet. `middleSurface` lagres fortsatt, men ingenting leser den.
 *
 * Skjermen i Bergen står på høykant (1080×1920), men tavla skal også se riktig
 * ut liggende. Pynten plasseres derfor i vh, og landskapet beskjæres på sidene
 * i stedet for å strekkes.
 *
 * Innholdet står i fast rekkefølge ovenfra: logo, varsler, velkomstmelding. Når
 * bildet har et tak og innholdet er høyere enn det, klippes det nedenfra, så
 * det alvorligste varselet (øverst, se `selectVisibleAlerts`) aldri er det som
 * forsvinner. Ikke sentrer innholdet: da klippes det fra begge kanter, og det
 * alvorligste varselet ryker først.
 */

/** Hvor høyt landskapet nederst er, i vh. Teksten står over det, dyrene i det. */
const GROUND = 11;

/**
 * Himmelen over varslene og hilsenen i full størrelse, med logoen øverst i den.
 * Logoen fylte tidligere hele dette området. Høyden er beholdt da logoen ble
 * lik på alle sidene, så varsler, hilsen, dyr og høyden på bildet ikke flyttet
 * seg. Skyene driver i det samme området.
 */
const SKY_AREA = '36vh';

/*
 * Kompakt bilde: velkomstbildet som slide i toppkarusellen, der feltet har
 * fast høyde (`TOP_FIELD_HEIGHT` i TopField.jsx, 42vh). Med en himmel på 36vh
 * var det rundt 6vh igjen til hilsenen, og overskriften forsvant.
 *
 * Himmelen er da ikke høyere enn logoområdet (`LOGO_AREA` i topLogoSize.js), og
 * alt det andre som er målt i vh — bakken, dyrene, sola, skyene, treet, stjernen
 * og julelysene — krympes med `COMPACT_SCALE`, så bildet henger sammen. Logoen
 * krympes ikke, den er lik overalt. Teksten krympes heller ikke: den skal leses
 * like godt som ellers. Målt på høykant 1080×1920 med ett varsel, overskrift,
 * hilsen og åpningstider: alt får plass i 42vh.
 *
 * Bildet i full størrelse regner alt med skala 1.
 */
const COMPACT_SCALE = 0.55;

/*
 * Dyrene er illustrasjoner fra Linje, Enturs designsystem
 * (entur/design-system, apps/documentation/src/downloads/illustrations), i
 * kontrastvarianten, som er laget for Entur-blå bakgrunn. De har tatt plassen
 * til ansatt-illustrasjonen, som var fra samme bibliotek og samme variant.
 *
 * Ett dyr per årstid står ved siden av velkomstmeldingen, der den ansatte
 * sto. Dyrene er valgt så de hører hjemme i landskapet, uten skilt eller
 * gangfelt rundt seg. Hvert dyr har sin egen høyde, så de står i forhold til
 * hverandre og til treet om høsten: pinnsvinet er lite, elgen stor.
 *
 * Hver illustrasjon er et kvadrat med bakkelinja omtrent 80 % ned. Marginen
 * under (`animalFeet`) er regnet slik at bakkelinja havner i den nærmeste
 * bakken, rundt 2vh over kanten, mens teksten står over landskapet (GROUND).
 */
const ANIMALS = {
    christmas: { name: 'snowman', height: 18 },
    winter: { name: 'polar-bear', height: 18 },
    spring: { name: 'moose', height: 21 },
    summer: { name: 'dog', height: 17 },
    autumn: { name: 'hedgehog', height: 12 },
};

/** 11vh (GROUND) ned til kanten, minus 2vh opp i bakken, pluss 20 % av høyden. */
function animalFeet(height, scale) {
    return `-${(9 + 0.2 * height) * scale}vh`;
}

/** Målene bildet tegnes med. Skala 1 er bildet i full størrelse. */
function sceneSizes(compact) {
    const scale = compact ? COMPACT_SCALE : 1;
    return {
        scale,
        sky: compact ? LOGO_AREA : SKY_AREA,
        vh: (value) => `${value * scale}vh`,
    };
}

const SCENES = {
    winter: { sky: '#181c56', far: '#aeb7e2', near: '#ffffff' },
    spring: { sky: '#292b6a', far: '#2f6b5e', near: '#5fb38a' },
    summer: { sky: '#393d79', far: '#256b4f', near: '#3f9a64', water: '#4d63b0' },
    autumn: { sky: '#292b6a', far: '#8a4b3a', near: '#d9883d' },
};

const CORAL = '#ff5959';
const PEACH = '#ffbf9e';
const GOLD = '#ffd16b';
const MINT = '#9fe0c4';
const WHITE = '#ffffff';

/**
 * `scene` er tavlas scene fra `sceneAt` (`christmas`, `winter`, …). Julepynten
 * og landskapet utledes her, så kalleren bare trenger å sende én verdi.
 *
 * `alertSlot` er varslene, ferdig rendret av `TopField`, som eier abonnementet.
 * De står der `<AlertBanner>` alltid har stått: under logoen, over hilsenen.
 */
function WelcomeScene({ alertSlot, heading, greetingText, openingHoursDays, showAnimal, scene: sceneName, fillsField, hasBottom, compact = false }) {
    const sizes = sceneSizes(compact);
    const christmas = sceneName === 'christmas';
    const season = landscapeOf(sceneName);
    const scene = SCENES[season] ?? SCENES.winter;
    const animal = showAnimal ? ANIMALS[christmas ? 'christmas' : season] ?? ANIMALS.winter : null;
    const style = {
        width: '100vw',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: scene.sky,
        color: WHITE,
        display: 'flex',
        flexDirection: 'column',
        ...sceneHeight(fillsField, hasBottom),
    };

    return (
        <Contrast style={style}>
            {FALLING_BY_SEASON[season] && (
                <Falling kind={FALLING_BY_SEASON[season]} palette={{ mode: 'dark' }} count={season === 'autumn' ? 60 : 48} />
            )}
            {season === 'summer' && <Sun sizes={sizes} />}
            {CLOUDS[season] && <Clouds clouds={CLOUDS[season]} sizes={sizes} />}
            <Landscape scene={scene} season={season} sizes={sizes} />
            {season === 'autumn' && <AutumnTree sizes={sizes} />}
            {christmas && <HangingStar sizes={sizes} />}

            <div style={{ height: sizes.sky, flexShrink: 0 }}>
                <TopLogo mode="dark" />
            </div>

            {/* marginTop: auto setter velkomstmeldingen ned på bakken når bildet
                er høyere enn innholdet (når bildet fyller feltet). */}
            <div style={{ position: 'relative', zIndex: 2, marginTop: 'auto', paddingBottom: sizes.vh(GROUND), display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {alertSlot}
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', width: '100%' }}>
                    {animal && (
                        // Dekorativ illustrasjon: tom alt. Dyret står med
                        // føttene nede i landskapet, under linja teksten står på.
                        <img
                            src={`/linje/${animal.name}.svg`}
                            alt=""
                            style={{ height: sizes.vh(animal.height), width: 'auto', display: 'block', marginBottom: animalFeet(animal.height, sizes.scale) }}
                        />
                    )}
                    {/* Overskriften står der uansett hvilke moduler tavla har. */}
                    <ErrorBoundary>
                        <div style={{ marginLeft: animal ? '1rem' : 0 }}>
                            <Heading2>{heading}</Heading2>
                            {greetingText && <LeadParagraph>{greetingText}</LeadParagraph>}
                            {openingHoursDays?.length > 0 && <OpeningHours days={openingHoursDays} />}
                        </div>
                    </ErrorBoundary>
                </div>
            </div>

            {christmas && <ChristmasLights sizes={sizes} />}
        </Contrast>
    );
}

/**
 * Hvor mye plass bildet får.
 *
 * `fillsField` betyr at bildet skal fylle feltet det står i: enten er det
 * alene i toppen og midten er tom, så det tar resten av skjermen, med eller
 * uten stripe, eller så er det en slide i toppkarusellen, der feltet har fast
 * høyde (`TOP_FIELD_HEIGHT` i TopField.jsx) og bildet skal fylle det.
 *
 * Ellers står bildet alene i toppen over midtkarusellen, og da gjelder taket
 * under. Tallene er de samme som før toppen og midtfeltet ble slått sammen:
 * toppen var faste 40vh, og midtfeltet hadde et tak på 28vh med bunnstripe og
 * 45vh uten. Stripa er faste `HEIGHT` fra BottomBand.jsx (180px), så taket må
 * ned når begge feltene under er der — ellers har karusellen ingenting igjen.
 *
 * Midtfeltets tak er målt på 1920×1080, ikke utledet. Med varsel, hilsen og
 * åpningstider vil innholdet ha rundt 42vh, og noe MÅ klippes på en tavle med
 * alle feltene. 28vh ga karusellen rundt 16vh — nok til at en plantegning er
 * til å kjenne igjen — og klipper åpningstidene nederst, som er den minst
 * kritiske raden. Et tak på 35vh ga karusellen 5vh og en plantegning på 22
 * piksler.
 *
 * Taket er i vh og stripa i piksler med vilje: stripa har et fysisk innhold som
 * trenger en bestemt høyde uansett skjerm. På høykant gir de to enhetene ulikt
 * utslag — regn etter før du stoler på tallene der. Endrer du HEIGHT i
 * BottomBand.jsx, må taket regnes ut på nytt.
 */
function sceneHeight(fillsField, hasBottom) {
    if (fillsField) {
        return { flex: 1, minHeight: 0 };
    }
    return { flexShrink: 0, maxHeight: hasBottom ? '68vh' : '85vh' };
}

/**
 * To fjellrygger nederst, omtrent som byfjellene. `slice` beskjærer sidene på
 * en smal skjerm i stedet for å klemme fjellene sammen: på høykant er bare
 * x fra rundt 345 til 1575 synlig. Detaljene står derfor innenfor det, og til
 * høyre for midten, der de ikke havner bak dyret til venstre.
 *
 * Hver årstid har sine detaljer i landskapet, og alle står stille:
 *
 * - vår: snø igjen på toppen, bjørker og blomster
 * - sommer: en fjord mellom fjellene og enga, med en seilbåt
 * - høst: tåke over fjellene, en rød hytte med lys i vinduet, vanndammer og
 *   blader på bakken
 */
function Landscape({ scene, season, sizes }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 1920 240"
            preserveAspectRatio="xMidYMax slice"
            style={{ position: 'absolute', left: 0, bottom: 0, width: '100%', height: sizes.vh(GROUND), zIndex: 1, display: 'block' }}
        >
            <path fill={scene.far} d={FAR_RIDGE} />
            {season === 'spring' && <SpringMountains />}
            {season === 'autumn' && <Fog />}
            {season === 'summer' && <Fjord water={scene.water} />}
            <path fill={scene.near} d={NEAR_RIDGE} />
            {season === 'spring' && <SpringMeadow />}
            {season === 'autumn' && <AutumnGround />}
        </svg>
    );
}

const FAR_RIDGE = 'M0 240 L0 120 C120 100 200 60 300 70 C380 78 420 112 520 102 C640 90 700 34 800 24 L860 20 C940 30 1000 90 1100 96 C1200 102 1260 62 1360 56 C1480 50 1560 100 1680 92 C1780 84 1850 62 1920 70 L1920 240 Z';
const NEAR_RIDGE = 'M0 240 L0 182 C200 160 380 176 560 168 C760 160 900 186 1100 178 C1300 170 1480 150 1680 160 C1800 166 1880 174 1920 170 L1920 240 Z';

/**
 * Snø igjen på den høyeste toppen: et hvitt felt med takkete underkant,
 * klippet av den bakre fjellryggen, så det aldri stikker over fjellet. (En
 * foss ble prøvd, men i denne størrelsen ble den bare en hvit stolpe.)
 */
function SpringMountains() {
    return (
        <g>
            <clipPath id="welcome-far-ridge">
                <path d={FAR_RIDGE} />
            </clipPath>
            <path
                clipPath="url(#welcome-far-ridge)"
                fill={WHITE}
                opacity="0.9"
                d="M600 0 H1100 V60 L1060 52 L1020 62 L980 48 L940 56 L900 42 L870 52 L840 40 L810 50 L780 42 L750 54 L720 46 L690 58 L660 50 L600 60 Z"
            />
        </g>
    );
}

/** Bjørker med lysegrønt løv til høyre, og blomster i graset. */
function SpringMeadow() {
    return (
        <g>
            {BIRCHES.map(([x, base, height]) => (
                <g key={x} transform={`translate(${x} ${base})`}>
                    <ellipse cx="0" cy={-height + 6} rx={height * 0.32} ry={height * 0.46} fill={MINT} />
                    <rect x="-3" y={-height * 0.7} width="6" height={height * 0.7} fill={WHITE} />
                    <rect x="-3" y={-height * 0.5} width="4" height="3" fill="#181c56" />
                    <rect x="-1" y={-height * 0.28} width="4" height="3" fill="#181c56" />
                </g>
            ))}
            {FLOWERS.map(([x, y, color]) => (
                <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
                    <circle r="7" fill={color} />
                    <circle r="2.8" fill={GOLD} />
                </g>
            ))}
        </g>
    );
}

/** [x, hvor stammen står, høyde]. */
const BIRCHES = [[1430, 160, 70], [1470, 158, 88], [1515, 156, 62]];

/** Tåkebanker over fjellene, Bergen om høsten. */
function Fog() {
    return (
        <g fill={WHITE}>
            <rect x="260" y="66" width="760" height="16" rx="8" opacity="0.22" />
            <rect x="980" y="88" width="820" height="14" rx="7" opacity="0.18" />
            <rect x="560" y="112" width="900" height="12" rx="6" opacity="0.14" />
        </g>
    );
}

/** En rød hytte med lys i vinduet, vanndammer og blader på bakken. */
function AutumnGround() {
    return (
        <g>
            <g transform="translate(1390 168)">
                <rect x="-30" y="-38" width="60" height="38" fill="#b8323a" />
                <rect x="-36" y="-66" width="10" height="20" fill="#181c56" transform="translate(48 0)" />
                <path d="M-40 -36 L0 -64 L40 -36 Z" fill="#181c56" />
                <rect x="-20" y="-28" width="14" height="13" fill={GOLD} />
                <rect x="6" y="-24" width="12" height="24" fill={WHITE} opacity="0.9" />
            </g>
            {PUDDLES.map(([x, y, rx]) => (
                <ellipse key={x} cx={x} cy={y} rx={rx} ry="5" fill="#aeb7e2" opacity="0.55" />
            ))}
            {FALLEN_LEAVES.map(([x, y, angle], index) => (
                <path
                    key={`${x}-${y}`}
                    transform={`translate(${x} ${y}) rotate(${angle}) scale(0.9)`}
                    d="M0 -10 C7 -6 8 3 0 10 C-8 3 -7 -6 0 -10 Z"
                    fill={LEAVES[index % LEAVES.length]}
                />
            ))}
        </g>
    );
}

const LEAVES = ['#ff5959', '#e8833a', '#f2b63c', '#c0532e'];
const PUDDLES = [[880, 214, 56], [1180, 224, 38], [1560, 212, 44]];
const FALLEN_LEAVES = [
    [420, 204, 30], [520, 222, -60], [640, 208, 80], [760, 226, 10], [1020, 206, -30],
    [1100, 226, 70], [1280, 208, -80], [1330, 228, 40], [1480, 222, -20], [1650, 226, 60],
];

/** Vannet fra foten av fjellene ned under enga, med noen bølgestreker og en seilbåt. */
function Fjord({ water }) {
    return (
        <g>
            <rect x="0" y="112" width="1920" height="128" fill={water} />
            <g stroke="#aeb7e2" strokeWidth="3" strokeLinecap="round" opacity="0.6">
                {WAVES.map(([x, y]) => (
                    <line key={`${x}-${y}`} x1={x} y1={y} x2={x + 46} y2={y} />
                ))}
            </g>
            <g transform="translate(1290 150)">
                <path d="M-46 0 L46 0 L34 16 L-34 16 Z" fill={CORAL} />
                <line x1="0" y1="0" x2="0" y2="-88" stroke={WHITE} strokeWidth="3" />
                <path d="M4 -84 L4 -6 L52 -6 Z" fill={WHITE} />
                <path d="M-4 -70 L-4 -6 L-38 -6 Z" fill={WHITE} opacity="0.85" />
            </g>
        </g>
    );
}

const WAVES = [
    [380, 128], [560, 140], [760, 126], [930, 146], [1110, 132], [1440, 128], [1520, 146], [1660, 136],
];

const FLOWERS = [
    [140, 200, WHITE], [260, 214, CORAL], [420, 196, PEACH], [610, 210, WHITE], [700, 224, CORAL],
    [880, 206, PEACH], [1010, 222, WHITE], [1180, 204, CORAL], [1330, 218, PEACH], [1470, 196, WHITE],
    [1560, 216, CORAL], [1720, 202, PEACH], [1840, 220, WHITE],
];

/**
 * Skyer som driver sakte over himmelen fra venstre mot høyre, om våren og
 * sommeren. Hver sky er sin egen CSS-animasjon på `transform` (se `.drifting`
 * i main.css), med negativ forsinkelse så de er spredt utover fra start.
 *
 * De er halvgjennomsiktige og holder seg i den øverste delen av himmelen, så
 * den hvite logoen og teksten fortsatt leses godt når en sky driver bak.
 * Om sommeren er det færre og lettere skyer; de driver foran sola.
 *
 * `top` er i vh fra toppen av bildet, `seconds` er tiden over hele bredden,
 * og `at` (0–1) hvor langt på veien skya er når siden lastes.
 */
const CLOUDS = {
    spring: [
        { top: 3, size: 1, seconds: 140, at: 0.1, opacity: 0.32 },
        { top: 11, size: 0.75, seconds: 180, at: 0.45, opacity: 0.24 },
        { top: 6, size: 1.2, seconds: 160, at: 0.75, opacity: 0.28 },
        { top: 22, size: 0.6, seconds: 210, at: 0.3, opacity: 0.18 },
    ],
    summer: [
        { top: 5, size: 0.9, seconds: 170, at: 0.2, opacity: 0.3 },
        { top: 15, size: 0.65, seconds: 220, at: 0.65, opacity: 0.22 },
    ],
};

function Clouds({ clouds, sizes }) {
    return (
        <div aria-hidden="true" className="drifting" style={{ height: sizes.sky }}>
            {clouds.map((cloud) => (
                <div
                    key={`${cloud.top}-${cloud.seconds}`}
                    className="drifting__cloud"
                    style={{
                        top: sizes.vh(cloud.top),
                        animationDuration: `${cloud.seconds}s`,
                        animationDelay: `-${cloud.seconds * cloud.at}s`,
                    }}
                >
                    <svg viewBox="0 0 220 90" style={{ display: 'block', width: `${22 * cloud.size}%`, opacity: cloud.opacity }}>
                        <path
                            fill={WHITE}
                            d="M30 86 C10 86 0 74 4 62 C8 50 22 46 34 50 C34 30 52 18 72 24 C82 6 112 0 130 14 C142 4 170 6 178 28 C200 26 218 42 214 60 C212 76 200 86 184 86 Z"
                        />
                    </svg>
                </div>
            ))}
        </div>
    );
}

/** En gul sol oppe til høyre. Står stille; skyene driver foran den. */
function Sun({ sizes }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="-60 -60 120 120"
            style={{ position: 'absolute', right: '8%', top: sizes.vh(4), height: sizes.vh(12), zIndex: 0, overflow: 'visible' }}
        >
            <g stroke={GOLD} strokeWidth="6" strokeLinecap="round">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
                    <line key={angle} x1="0" y1="-40" x2="0" y2="-54" transform={`rotate(${angle})`} />
                ))}
            </g>
            <circle r="30" fill={GOLD} />
        </svg>
    );
}

/** Et lauvtre i høstfarger nede til venstre, på bakken. */
function AutumnTree({ sizes }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 160 200"
            style={{ position: 'absolute', left: '2%', bottom: sizes.vh(1.5), height: sizes.vh(20), zIndex: 1, overflow: 'visible' }}
        >
            <path d="M74 200 L76 120 L60 96 M77 130 L98 100" stroke="#6b4a2e" strokeWidth="10" strokeLinecap="round" fill="none" />
            <circle cx="80" cy="70" r="48" fill="#d9883d" />
            <circle cx="44" cy="92" r="32" fill={CORAL} />
            <circle cx="118" cy="90" r="34" fill="#f2b63c" />
            <circle cx="82" cy="34" r="30" fill="#c0532e" />
        </svg>
    );
}

/** En julestjerne som henger i en snor fra toppen, oppe til høyre ved logoen. */
function HangingStar({ sizes }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 120 240"
            style={{ position: 'absolute', right: '7%', top: 0, height: sizes.vh(21), zIndex: 1, overflow: 'visible' }}
        >
            <GlowDefs />
            <line x1="60" y1="0" x2="60" y2="118" stroke="#6b6fa6" strokeWidth="2" />
            <g transform="translate(60 170)">
                <circle className="season-glow" r="62" fill="url(#season-glow-peach)" style={glowTiming(3)} />
                <path d={starPath(50, 20)} fill={WHITE} stroke={PEACH} strokeWidth="3" strokeLinejoin="round" />
                <path d={starPath(22, 9)} fill={PEACH} opacity="0.6" />
            </g>
        </svg>
    );
}

/** En femtakket stjerne med spissen opp, sentrert i origo. */
function starPath(outer, inner) {
    const points = [];
    for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? outer : inner;
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        points.push(`${(Math.cos(angle) * r).toFixed(1)} ${(Math.sin(angle) * r).toFixed(1)}`);
    }
    return `M${points.join(' L')} Z`;
}

/*
 * Julelysene er hentet fra julemodusen på billettautomatene
 * (entur/automat-app, apps/ui/src/seasonal/christmas): buer med store pærer,
 * hver pære litt skjev langs ledningen. Der svaier de i vinden og lyser opp
 * når man trykker på dem. Her henger de stille og gløder bare sakte, hver i
 * sin takt, og automatenes `scale`/`translate`/`rotate`-egenskaper er
 * skrevet om til `transform`, som Chromium 85 forstår.
 *
 * Ledningen er 2160 enheter bred med fire buer, og `xMidYMin slice` med fast
 * høyde holder pærene like store på høykant og liggende: en smal skjerm viser
 * de midterste buene, en bred viser mer av dem.
 */
const SWAG = 540;
const SAG = 34;
const LIGHTS_WIDTH = SWAG * 4;
const BULB_SCALE = 1.25;
/** Høyden på julelysene i piksler, i bildet i full størrelse. */
const LIGHTS_HEIGHT = 130;
const BULB_COLORS = ['coral', 'gold', 'white', 'mint'];
// Små faste avvik, så pærene henger litt ujevnt, som en håndtegnet strek.
const WOBBLE = [-3, 2, -2, 3];
const BULBS = [0, 1, 2, 3].flatMap((swag) =>
    [0.25, 0.5, 0.75].map((t) => ({
        x: swag * SWAG + t * SWAG,
        y: SAG * 4 * t * (1 - t),
        tilt: ((Math.atan((SAG * 4 * (1 - 2 * t)) / SWAG) * 180) / Math.PI) * 0.6,
    })),
).map((bulb, i) => ({ ...bulb, tilt: bulb.tilt + WOBBLE[i % WOBBLE.length], color: BULB_COLORS[i % BULB_COLORS.length] }));

function ChristmasLights({ sizes }) {
    return (
        <svg
            aria-hidden="true"
            viewBox={`0 0 ${LIGHTS_WIDTH} 130`}
            preserveAspectRatio="xMidYMin slice"
            style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: LIGHTS_HEIGHT * sizes.scale, zIndex: 3, overflow: 'visible' }}
        >
            <GlowDefs />
            <g fill="none" stroke="#6b6fa6" strokeWidth="3.5" strokeLinecap="round">
                {[0, 1, 2, 3].map((swag) => (
                    <path key={swag} d={`M${swag * SWAG} 0 Q${swag * SWAG + SWAG / 2} ${SAG * 2} ${(swag + 1) * SWAG} 0`} />
                ))}
            </g>
            {[0, 1, 2, 3, 4].map((hook) => (
                <circle key={hook} cx={hook * SWAG} cy="1" r="4.5" fill="#6b6fa6" />
            ))}
            {BULBS.map((bulb, i) => (
                <g key={bulb.x} transform={`translate(${bulb.x} ${bulb.y}) rotate(${bulb.tilt}) scale(${BULB_SCALE})`}>
                    <ellipse
                        className="season-glow"
                        cx="0"
                        cy="28"
                        rx="30"
                        ry="34"
                        fill={`url(#season-glow-${bulb.color})`}
                        style={glowTiming(i)}
                    />
                    <rect x="-7" y="-1" width="14" height="13" rx="3" fill="#8f91b8" />
                    <path d="M-7 10 C-17 18 -16 34 -6 43 Q0 48 6 43 C16 34 17 18 7 10 Z" fill={GLOW_COLORS[bulb.color]} />
                    <path d="M-6 18 Q-9 25 -6 32" stroke={WHITE} strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" fill="none" />
                </g>
            ))}
        </svg>
    );
}

const GLOW_COLORS = { coral: CORAL, gold: GOLD, white: WHITE, mint: MINT, peach: PEACH };

/**
 * Myk glød i hver farge. Hver SVG har sin egen kopi: ID-ene er like, så
 * nettleseren bruker den første, og den er alltid lik.
 */
function GlowDefs() {
    return (
        <defs>
            {Object.entries(GLOW_COLORS).map(([name, color]) => (
                <radialGradient key={name} id={`season-glow-${name}`}>
                    <stop offset="0%" stopColor={color} stopOpacity="0.9" />
                    <stop offset="45%" stopColor={color} stopOpacity="0.35" />
                    <stop offset="100%" stopColor={color} stopOpacity="0" />
                </radialGradient>
            ))}
        </defs>
    );
}

/** Ulik lengde og startpunkt, så ingen to lys gløder i takt. */
function glowTiming(i) {
    return {
        animationDuration: `${1.6 + ((i * 3) % 4) * 0.4}s`,
        animationDelay: `-${(i * 0.9) % 2}s`,
    };
}

export default WelcomeScene;
