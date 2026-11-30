import { useEffect, useRef, useState } from 'react';
import { colors, semantic } from '@entur/tokens';

import {
    ADVENT_DOOR_LAYOUT,
    adventDate,
    adventGrid,
    adventState,
    featuredDoor,
    isQuizDoor,
    yesterdayDoor,
} from '../boards/advent';
import { fetchRevealedKey } from '../quiz/quizRepository';
import { networkNow } from '../time/networkClock';
import QrCode from './QrCode';
import { FlakeIcon } from './Snowfall';

/** Hvor ofte kalenderen ser på klokka. Nok til å bytte luke rett over midnatt. */
const CLOCK_TICK_MS = 60 * 1000;

const WHITE = '#ffffff';
const BLUE = colors.brand.blue;

/**
 * Tallene og overskriften står i den dype røde fra Entur-tokenene — julefargen,
 * og 5.33 i kontrast mot hvitt.
 */
const RED = semantic.fill.negative.deep;

/**
 * Kanten rundt en hvit luke. På mørke flater (også den røde) skiller den hvite
 * luka seg ut av seg selv. På lyse flater trengs en kant, ellers forsvinner
 * luka helt mot den hvite flaten.
 */
function doorEdge(palette) {
    return palette.mode === 'dark' ? 'none' : `2px solid ${palette.text}`;
}

/**
 * Julekalenderen som en slide i karusellen: kvadratiske luker i et rutenett,
 * og én stor luke med innholdet inne i seg — dagens i desember.
 *
 * Datoen kommer fra `networkNow`, ikke `new Date()`: klokka på skjermen går
 * feil, og en luke som åpner seg en time for tidlig er synlig for alle.
 *
 * Kalenderen holder sin egen klokke i stedet for å regne datoen én gang ved
 * montering. Karusellen avmonterer sliden når den bytter, men står kalenderen
 * alene i karusellen, monteres den aldri på nytt — og da ville luka for i går
 * stått der hele dagen.
 *
 * Rutestørrelsen måles med ResizeObserver og regnes ut i `adventGrid`, fordi
 * CSS `aspect-ratio` er for nytt for Tizen-skjermen.
 *
 * En quizluke får alternativene og en QR-kode til svarsiden. Under står
 * gårsdagens riktige svar, når gårsdagens luke var en quiz og fasiten kan
 * leses (den kan det først når luka er stengt).
 */
function AdventCalendar({ boardId, year, doors, palette }) {
    const [now, setNow] = useState(() => networkNow());
    const [size, setSize] = useState({ width: 0, height: 0 });
    const boxRef = useRef(null);

    useEffect(() => {
        const id = setInterval(() => setNow(networkNow()), CLOCK_TICK_MS);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        const element = boxRef.current;
        if (!element) {
            return undefined;
        }
        const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    const state = adventState(now);
    const featured = featuredDoor(state);
    const grid = adventGrid(size.width, size.height);
    const yesterday = useYesterdayAnswer(boardId, year, doors, now);

    const items = ADVENT_DOOR_LAYOUT.filter((number) => number !== featured).map((number) => (
        <Door key={number} number={number} open={number <= state.openedUpTo} cell={grid.cell} palette={palette} />
    ));
    // Pynten fordeles utover i stedet for å samles nederst til høyre.
    for (let index = 0; index < grid.ornaments; index += 1) {
        const at = Math.round(((index + 1) * items.length) / (grid.ornaments + 1)) + index;
        items.splice(at, 0, <Ornament key={`pynt-${index}`} cell={grid.cell} palette={palette} />);
    }

    return (
        <div style={{
            width: '100%', height: '100%', boxSizing: 'border-box', padding: '1.25rem 2rem',
            color: palette.text, overflow: 'hidden',
        }}>
            <div ref={boxRef} style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {grid.cell > 0 && (
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)`,
                        gridTemplateRows: `repeat(${grid.rows}, ${grid.cell}px)`,
                        gridGap: `${grid.gap}px`,
                        gridAutoFlow: 'row dense',
                    }}>
                        <FeaturedDoor
                            number={featured}
                            state={state}
                            door={doors[featured - 1]}
                            answerUrl={`${window.location.origin}/q/${boardId}`}
                            yesterday={yesterday}
                            grid={grid}
                            palette={palette}
                        />
                        {items}
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * Gårsdagens riktige svar som tekst («B) 2010»), eller `null`.
 *
 * Avhenger av datoen som streng, ikke av `doors`-objektet: tavla gir et nytt
 * objekt ved hver lagring i admin, og fasiten skal hentes én gang per dag.
 * Selve hentingen er cachet i `fetchRevealedKey`, så remonteringene karusellen
 * gjør hvert bytte, koster ingenting.
 */
function useYesterdayAnswer(boardId, year, doors, now) {
    const door = yesterdayDoor(now);
    const quizDoor = door !== null && isQuizDoor(doors[door - 1]) ? doors[door - 1] : null;
    const date = quizDoor ? adventDate(year, door) : null;
    const [key, setKey] = useState(null);
    // Prøv igjen hver time: en lesing som feilet rett over midnatt skal ikke
    // gi en dag uten svar, og en rettet fasit skal slå gjennom. Selve lesingen
    // er cachet i en time, så dette koster én lesing i timen.
    const hour = Math.floor(now.getTime() / (60 * 60 * 1000));

    useEffect(() => {
        if (!date || !boardId) {
            return undefined;
        }
        let current = true;
        fetchRevealedKey(boardId, date)
            .then((found) => {
                // Datoen lagres med, så en fasit fra forrige dag aldri vises
                // under en ny dags luke mens den nye hentes.
                if (current) setKey(found ? { ...found, date } : null);
            })
            .catch((error) => console.warn('Kunne ikke hente gårsdagens fasit', error));
        return () => {
            current = false;
        };
    }, [boardId, date, hour]);

    if (!quizDoor || !key || key.date !== date || key.correct >= quizDoor.options.length) {
        return null;
    }
    return `${letter(key.correct)}) ${quizDoor.options[key.correct]}`;
}

function letter(index) {
    return String.fromCharCode(65 + index);
}

const DOOR_BASE = {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    borderRadius: '0.5rem', boxSizing: 'border-box', fontWeight: 700, lineHeight: 1,
};

/**
 * Én liten luke. Alle er like: hvite, med tallet i rødt. Åpnet er luka «slått
 * opp» — tom, med stiplet ramme og dempet tall i flatens tekstfarge.
 */
function Door({ number, open, cell, palette }) {
    if (open) {
        return (
            <div style={{
                ...DOOR_BASE,
                border: `3px dashed ${palette.text}`,
                color: palette.text,
                opacity: 0.45,
                fontSize: `${Math.round(cell * 0.32)}px`,
            }}>
                {number}
            </div>
        );
    }
    return (
        <div style={{
            ...DOOR_BASE,
            backgroundColor: WHITE,
            color: RED,
            border: doorEdge(palette),
            fontSize: `${Math.round(cell * 0.42)}px`,
        }}>
            {number}
        </div>
    );
}

/** Ruta som blir til overs på høykant: et snøfnugg i stedet for et hull. */
function Ornament({ cell, palette }) {
    return (
        <div style={{ ...DOOR_BASE, opacity: palette.mode === 'dark' ? 0.6 : 0.35 }} aria-hidden="true">
            <FlakeIcon size={Math.round(cell * 0.5)} />
        </div>
    );
}

/**
 * Den store luka, med innholdet inne i seg.
 *
 * Hvit som de andre lukene. Før 1. desember står luke 1 her, lukket. I
 * desember er det dagens luke, slått opp: overskrift og dato i rødt over en
 * stiplet strek, og teksten under. Etter julaften står luke 24 her som
 * «God jul!».
 *
 * Teksten krymper når den er lang, så 140 tegn får plass uten å klippes.
 */
function FeaturedDoor({ number, state, door, answerUrl, yesterday, grid, palette }) {
    const side = grid.cell * grid.span + grid.gap * (grid.span - 1);
    const pad = Math.round(side * 0.06);
    const frame = {
        gridColumn: `${grid.featuredColumn} / span ${grid.span}`,
        gridRow: `${grid.featuredRow} / span ${grid.span}`,
        borderRadius: '0.75rem', boxSizing: 'border-box', overflow: 'hidden',
        backgroundColor: WHITE, border: doorEdge(palette),
    };

    if (state.phase === 'before') {
        return (
            <div style={{ ...DOOR_BASE, ...frame, flexDirection: 'column', color: RED }}>
                <div style={{ fontSize: `${Math.round(side * 0.4)}px` }}>{number}</div>
                <div style={{ fontSize: `${Math.round(side * 0.07)}px`, fontWeight: 600, marginTop: `${Math.round(side * 0.04)}px` }}>
                    Åpnes 1. desember
                </div>
            </div>
        );
    }

    const heading = state.phase === 'after' ? 'God jul!' : `Luke ${number}`;
    const label = state.phase === 'after' ? 'Alle lukene er åpnet' : `${number}. desember`;
    // Bare dagens luke kan besvares; etter julaften er det ingen QR å vise.
    const quiz = state.phase === 'during' && isQuizDoor(door);
    const text = door.text;
    const unit = side / 100;
    const px = (n) => `${Math.round(n * unit)}px`;

    return (
        <div style={{ ...frame, color: BLUE, display: 'flex', flexDirection: 'column', padding: `0 ${pad}px` }}>
            <div style={{
                color: RED, padding: `${px(4)} 0 ${px(2.5)}`,
                borderBottom: `3px dashed ${RED}`,
                display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
            }}>
                <span style={{ fontSize: px(7.5), fontWeight: 700 }}>{heading}</span>
                <span style={{ fontSize: px(3.8), fontWeight: 600 }}>{label}</span>
            </div>

            {quiz ? (
                // Spørsmålet over hele bredden, alternativene til venstre for
                // QR-koden. QR-koden får 42 % av luka — rundt 150 px på en
                // 1080p-skjerm — så den kan skannes fra en meter unna.
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: `${px(2.5)} 0` }}>
                    <p style={{ margin: `0 0 ${px(2.5)}`, fontSize: px(text.length > 70 ? 4.4 : 5.2), lineHeight: 1.25, fontWeight: 600 }}>
                        {text}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <div style={{ flex: 1, minWidth: 0, marginRight: px(3) }}>
                            {door.options.map((option, index) => (
                                <div key={index} style={{ fontSize: px(4.6), lineHeight: 1.4 }}>
                                    <span style={{ color: RED, fontWeight: 700 }}>{letter(index)})</span> {option}
                                </div>
                            ))}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <QrCode value={answerUrl} size={Math.round(42 * unit)} />
                            <span style={{ fontSize: px(3.4), fontWeight: 600, marginTop: px(1), color: RED }}>Skann og svar</span>
                        </div>
                    </div>
                </div>
            ) : (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', padding: `${px(4)} 0` }}>
                    {text
                        ? <p style={{ margin: 0, fontSize: px(text.length > 70 ? 6.2 : 8), lineHeight: 1.3, fontWeight: 500 }}>{text}</p>
                        : (
                            <div style={{ width: '100%', display: 'flex', justifyContent: 'center', color: RED }}>
                                <FlakeIcon size={Math.round(side * 0.35)} />
                            </div>
                        )}
                </div>
            )}

            {yesterday && (
                <div style={{ borderTop: `1px solid ${BLUE}22`, padding: `${px(2.2)} 0 ${px(3)}`, fontSize: px(3.6) }}>
                    Gårsdagens svar: <strong>{yesterday}</strong>
                </div>
            )}
        </div>
    );
}

export default AdventCalendar;
