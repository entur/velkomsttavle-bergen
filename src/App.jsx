import { useState, useEffect } from 'react';
import Weather from './components/Weather';
import OfficeMap from './floorplan/OfficeMap';
import Carousel from './components/Carousel';
import BottomBand from './components/BottomBand';
import ErrorBoundary from './components/ErrorBoundary';
import TopField from './components/TopField';
import TextSlide from './components/TextSlide';
import LookerSlide from './components/LookerSlide';
import BoardMissing from './components/BoardMissing';
import Departures from './components/Departures';
import AdventCalendar from './components/AdventCalendar';
import { startWeatherPolling } from './weather/metForecast';
import { startDeparturePolling } from './departures/enturDepartures';
import { startHealthPolling } from './health/healthPolling';
import { healthUrlsKey } from './health/healthUrlsKey';
import { startStatuspagePolling } from './statuspage/statuspagePolling';
import { networkNow, startClockSync } from './time/networkClock';
import { sceneAt } from './boards/season';
import { greetingAt } from './boards/greeting';
import { osloDateParts } from './boards/advent';
import { activeScreen } from './boards/activeScreen';
import { subscribeToBoard } from './boards/boardsRepository';
import { GREETING_AUTO, boardHeading, findElement } from './boards/boardConfig';
import { DEFAULT_BOARD_ID } from './routing/parseRoute';
import { surfacePalette } from './boards/surfaces';

/**
 * Hvor ofte tavla regner ut hva som skal vises: visningstidene, årstiden og
 * hilsenen. Samme takt som varslene reevalueres i (`useBoardAlerts`).
 */
const SCREEN_REFRESH_MS = 30 * 1000;

function App({ boardId = DEFAULT_BOARD_ID }) {
    const [board, setBoard] = useState({ status: 'loading' });
    const [weather, setWeather] = useState(null);
    const [departures, setDepartures] = useState(null);
    const [health, setHealth] = useState(null);
    const [statuspage, setStatuspage] = useState(null);
    const [now, setNow] = useState(() => networkNow());

    // Klokka på skjermen går ikke riktig, og nedtellinga i avgangsvisninga
    // regner mot den. Synkroniseringa eies av App, som står montert hele tida
    // — samme grunn som for været og avgangene lenger nede.
    useEffect(() => startClockSync(), []);

    useEffect(() => subscribeToBoard(
        boardId,
        (config) => setBoard(config ? { status: 'ready', config } : { status: 'missing' }),
        (error) => {
            console.error('Kunne ikke hente tavla', error);
            setBoard({ status: 'missing' });
        },
    ), [boardId]);

    // Klokka tavla viser etter. Den oppdateres hvert 30. sekund, og det er
    // det som får App til å rendre på nytt, så visningstider, årstid, jul og
    // hilsen følger tida uten at noe lastes på nytt.
    useEffect(() => {
        const interval = setInterval(() => setNow(networkNow()), SCREEN_REFRESH_MS);
        return () => clearInterval(interval);
    }, []);

    const config = board.status === 'ready' ? board.config : null;
    const screen = config ? config.screen : null;
    const topPalette = config ? surfacePalette(config.topSurface) : null;
    const carouselPalette = config ? surfacePalette(config.carouselSurface) : null;
    const bottomPalette = config ? surfacePalette(config.bottomSurface) : null;
    // Været kan stå i midten eller i stripa, aldri begge: normaliseringen
    // lar bunnen vinne. Oppslaget må derfor lete begge steder, men finner
    // høyst ett treff — og pollingen under startes bare én gang.
    //
    // Oppslaget går i hele skjermen, ikke bare i det som vises nå. Ellers
    // ville pollingen stoppet og startet med visningstidene, og været eller
    // avgangene manglet de første sekundene hver gang sliden kom tilbake.
    const weatherModule = screen
        ? (findElement(screen.bottom, 'weather') ?? findElement(screen.middle, 'weather'))
        : undefined;

    // Avhengighetene er tall, ikke modul-objektet. onSnapshot gir et nytt objekt
    // for hver eneste oppdatering av tavle-dokumentet, og et objekt her ville
    // startet pollingen på nytt — altså et nytt kall til api.met.no — hver gang
    // noen lagret i admin. MET sine vilkår ber om det motsatte.
    const lat = weatherModule ? weatherModule.lat : null;
    const lng = weatherModule ? weatherModule.lng : null;

    // Pollingen ligger her, ikke i Weather: karusellen rendrer bare den aktive
    // sliden, så Weather avmonteres og remonteres omtrent hvert minutt.
    useEffect(() => {
        if (lat === null || lng === null) {
            return undefined;
        }
        return startWeatherPolling({ location: { lat, lng }, onData: setWeather });
    }, [lat, lng]);

    // Samme mønster som været: avhengigheten er en streng, ikke modul-objektet.
    // onSnapshot gir et nytt objekt for hver oppdatering av tavla, og et objekt
    // her ville startet pollingen på nytt hver gang noen lagret i admin.
    const departuresModule = screen ? findElement(screen.middle, 'departures') : undefined;
    const stopPlaceId = departuresModule ? departuresModule.stopPlaceId : null;

    // Pollingen ligger her, ikke i Departures: karusellen rendrer bare den
    // aktive sliden, så komponenten avmonteres og remonteres hver gang sliden
    // kommer tilbake.
    useEffect(() => {
        if (stopPlaceId === null) {
            return undefined;
        }
        setDepartures(null);
        return startDeparturePolling({ stopPlaceId, onData: setDepartures });
    }, [stopPlaceId]);

    // Som været: hentes så lenge elementet står på tavla, også utenom
    // visningstiden, så stripa er klar når den vises. Hvilke tjenester som er
    // valgt, påvirker ikke hentingen, bare hva stripa plukker ut av svaret.
    const hasStatuspage = Boolean(screen && findElement(screen.bottom, 'statuspage'));

    useEffect(() => {
        if (!hasStatuspage) {
            return undefined;
        }
        setStatuspage(null);
        return startStatuspagePolling({ onData: setStatuspage });
    }, [hasStatuspage]);

    const active = activeScreen(screen, now);

    // Driftsstatusen slås opp i det som vises nå, ikke i hele skjermen som
    // været: helsesjekkene er teamets egne tjenester, og de skal ikke spørres
    // hvert minutt utenom visningstiden. Avhengigheten er adressene som streng,
    // av samme grunn som over, og uavhengig av rekkefølgen (`healthUrlsKey`).
    const statusElement = findElement(active.top, 'status');
    const healthUrls = healthUrlsKey(statusElement);

    // Pollingen ligger her, ikke i StatusSlide: karusellen avmonterer sliden
    // mellom hver visning, og dempingen må huske forrige svar. Svarene tømmes
    // også når elementet går ut av visningstiden. Ellers ville et gammelt «Alt
    // i orden» stått der når det kom tilbake, til første nye svar.
    useEffect(() => {
        setHealth(null);
        if (healthUrls === null) {
            return undefined;
        }
        return startHealthPolling({ urls: JSON.parse(healthUrls), onData: setHealth });
    }, [healthUrls]);

    if (board.status === 'loading') {
        return null;
    }
    if (board.status === 'missing') {
        return <BoardMissing boardId={boardId} />;
    }

    // Typer karusellen ikke kjenner, faller bort her.
    const slides = active.middle.map((module) => {
        if (module.type === 'weather') {
            return {
                id: module.id,
                node: <ErrorBoundary><Weather weather={weather} palette={carouselPalette} /></ErrorBoundary>,
            };
        }
        if (module.type === 'floorplan') {
            return {
                id: module.id,
                node: <ErrorBoundary><OfficeMap palette={carouselPalette} /></ErrorBoundary>,
            };
        }
        if (module.type === 'departures') {
            return {
                id: module.id,
                node: (
                    <ErrorBoundary>
                        <Departures
                            departures={departures}
                            stopPlaceName={module.stopPlaceName}
                            palette={carouselPalette}
                        />
                    </ErrorBoundary>
                ),
            };
        }
        if (module.type === 'advent') {
            return {
                id: module.id,
                node: (
                    <ErrorBoundary>
                        <AdventCalendar
                            boardId={boardId}
                            // Fase 0-tavler har ikke lagret noe år: da gjelder i år.
                            year={module.year ?? osloDateParts(now).year}
                            doors={module.doors}
                            palette={carouselPalette}
                        />
                    </ErrorBoundary>
                ),
            };
        }
        if (module.type === 'looker') {
            return {
                id: module.id,
                keepMounted: true,
                render: ({ active: visible, alone }) => (
                    <ErrorBoundary>
                        <LookerSlide name={module.name} url={module.url} active={visible} alone={alone} />
                    </ErrorBoundary>
                ),
            };
        }
        if (module.type === 'text') {
            return {
                id: module.id,
                node: (
                    <ErrorBoundary>
                        <TextSlide
                            title={module.title}
                            body={module.body}
                            illustration={module.illustration}
                            palette={carouselPalette}
                        />
                    </ErrorBoundary>
                ),
            };
        }
        return null;
    }).filter(Boolean);

    const hasMiddle = slides.length > 0;
    const hasBottom = active.bottom.length > 0;
    // Velkomstbildet har sine egne årstider. Det slås opp i hele skjermen,
    // så scenen og hilsenen er klare også mens bildet ikke har visningstid.
    // Uten velkomstbilde gjelder standardårstidene.
    const welcomeElement = findElement(screen.top, 'welcome');
    const scene = sceneAt(now, welcomeElement ? welcomeElement.seasons : undefined);
    const autoGreeting = greetingAt(now, { christmas: scene === 'christmas' });

    const welcomeProps = {
        heading: boardHeading(config.placeName),
        greetingText: welcomeElement ? greetingTextFrom(welcomeElement.greeting, autoGreeting) : null,
        openingHoursDays: welcomeElement ? welcomeElement.openingHours : null,
        showAnimal: welcomeElement ? welcomeElement.showAnimal : false,
        scene,
    };

    return (
        <div className="app" style={{ minHeight: '100vh', minWidth: '100vw', width: '100vw', height: '100vh', boxSizing: 'border-box', margin: 0, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <TopField
                boardId={boardId}
                elements={active.top}
                palette={topPalette}
                welcomeProps={welcomeProps}
                health={health}
                now={now}
                hasMiddle={hasMiddle}
                hasBottom={hasBottom}
            />
            {hasMiddle && <Carousel slides={slides} palette={carouselPalette} />}
            {hasBottom && (
                <BottomBand modules={active.bottom} palette={bottomPalette} weather={weather} statuspage={statuspage} now={now} />
            )}
        </div>
    );
}

/** Hilsenen slik den skal stå på skjermen, eller null når tavla ikke har noen. */
function greetingTextFrom(greeting, autoGreeting) {
    if (greeting === null) {
        return null;
    }
    return greeting === GREETING_AUTO ? autoGreeting : greeting;
}

export default App;
