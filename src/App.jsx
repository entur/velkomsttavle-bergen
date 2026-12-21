import { useState, useEffect } from 'react';
import Weather from './components/Weather';
import OfficeMap from './floorplan/OfficeMap';
import Carousel from './components/Carousel';
import BottomBand from './components/BottomBand';
import ErrorBoundary from './components/ErrorBoundary';
import WelcomeScene from './components/WelcomeScene';
import BoardMissing from './components/BoardMissing';
import Departures from './components/Departures';
import AdventCalendar from './components/AdventCalendar';
import { startWeatherPolling } from './weather/metForecast';
import { startDeparturePolling } from './departures/enturDepartures';
import { networkNow, startClockSync } from './time/networkClock';
import { landscapeOf, sceneAt } from './boards/season';
import { greetingAt } from './boards/greeting';
import { osloDateParts } from './boards/advent';
import { subscribeToBoard } from './boards/boardsRepository';
import { GREETING_AUTO, boardHeading, findElement } from './boards/boardConfig';
import { DEFAULT_BOARD_ID } from './routing/parseRoute';
import { surfacePalette } from './boards/surfaces';

const GREETING_REFRESH_MS = 15 * 60 * 1000;

function App({ boardId = DEFAULT_BOARD_ID }) {
    const [board, setBoard] = useState({ status: 'loading' });
    const [weather, setWeather] = useState(null);
    const [departures, setDepartures] = useState(null);
    const [autoGreeting, setAutoGreeting] = useState(() => greetingAt(new Date(), { christmas: sceneAt(new Date()) === 'christmas' }));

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

    // Hilsenen byttes hvert 15. minutt, uavhengig av configen. Det er også
    // det som får App til å rendre på nytt, så årstid og jul følger datoen.
    useEffect(() => {
        const update = () => setAutoGreeting(greetingAt(new Date(), { christmas: sceneAt(new Date()) === 'christmas' }));
        update();
        const interval = setInterval(update, GREETING_REFRESH_MS);
        return () => clearInterval(interval);
    }, []);

    const config = board.status === 'ready' ? board.config : null;
    const screen = config ? config.screen : null;
    const carouselPalette = config ? surfacePalette(config.carouselSurface) : null;
    const bottomPalette = config ? surfacePalette(config.bottomSurface) : null;
    // Været kan stå i midten eller i stripa, aldri begge: normaliseringen
    // lar bunnen vinne. Oppslaget må derfor lete begge steder, men finner
    // høyst ett treff — og pollingen under startes bare én gang.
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

    if (board.status === 'loading') {
        return null;
    }
    if (board.status === 'missing') {
        return <BoardMissing boardId={boardId} />;
    }

    // Tekstsidene rendres ikke ennå, og faller bort her sammen med alt annet
    // karusellen ikke kjenner.
    const slides = screen.middle.map((module) => {
        if (module.type === 'weather') {
            return {
                node: <ErrorBoundary><Weather weather={weather} palette={carouselPalette} /></ErrorBoundary>,
            };
        }
        if (module.type === 'floorplan') {
            return {
                node: <ErrorBoundary><OfficeMap palette={carouselPalette} /></ErrorBoundary>,
            };
        }
        if (module.type === 'departures') {
            return {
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
                node: (
                    <ErrorBoundary>
                        <AdventCalendar
                            boardId={boardId}
                            // Fase 0-tavler har ikke lagret noe år: da gjelder i år.
                            year={module.year ?? osloDateParts(networkNow()).year}
                            doors={module.doors}
                            palette={carouselPalette}
                        />
                    </ErrorBoundary>
                ),
            };
        }
        return null;
    }).filter(Boolean);

    const hasCarousel = slides.length > 0;
    const hasBottom = screen.bottom.length > 0;
    // Uten velkomstbilde i toppen står bildet der likevel, uten hilsen,
    // åpningstider og dyr.
    const welcomeElement = findElement(screen.top, 'welcome');
    // Juletemaet og årstiden følger datoen, ikke et valg på tavla. Regnes ved
    // hver rendring; App rendrer minst hvert 15. minutt når hilsenen byttes.
    const now = networkNow();
    const scene = sceneAt(now);
    const christmas = scene === 'christmas';
    const season = landscapeOf(scene);

    const welcome = {
        boardId,
        heading: boardHeading(config.placeName),
        greetingText: welcomeElement ? greetingTextFrom(welcomeElement.greeting, autoGreeting) : null,
        openingHoursDays: welcomeElement ? welcomeElement.openingHours : null,
        showAnimal: welcomeElement ? welcomeElement.showAnimal : false,
        season,
        hasCarousel,
        hasBottom,
    };

    return (
        <div className="app" style={{ minHeight: '100vh', minWidth: '100vw', width: '100vw', height: '100vh', boxSizing: 'border-box', margin: 0, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <WelcomeScene christmas={christmas} {...welcome} />
            {hasCarousel && <Carousel slides={slides} palette={carouselPalette} />}
            {hasBottom && (
                <BottomBand modules={screen.bottom} palette={bottomPalette} weather={weather} />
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
