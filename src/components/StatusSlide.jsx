import { useRef } from 'react';
import { Heading1, LeadParagraph } from '@entur/typography';

import { healthView } from '../health/healthView';
import HealthBadge from './HealthBadge';
import SlideSurface from './SlideSurface';
import { useFitScale } from './useFitScale';

/**
 * Driftsstatusen: et stort merke med overskriften, og en rad per tjeneste.
 *
 * Bare visning. `states` er svarene per adresse fra `App`, som eier hentingen,
 * og `healthView` avgjør ordlyden og rekkefølgen.
 *
 * Er det få rader, er overskriften stor og radene smalere enn flaten, midt på.
 * Med mange rader, eller når mange feiler, blir alt tettere (`ROOMY_LINES`).
 *
 * Skriften regnes av hele flaten og krymper om innholdet ikke får plass, som i
 * `TextSlide`. Målt på høykant 1080×1920 i toppfeltet på 44vh, med logo: med
 * inntil fem tjenester oppe er overskriften 63 piksler, navnene 32 og teksten
 * 27. Med ett kort varsel og fem tjenester nede blir navnene 23 og teksten 20,
 * og med ti nede 16 og 14. Med ett varsel på 400 tegn er de 19 og 16 for fem
 * nede, og 16 og 14 for ti. Alle radene er synlige i disse tilfellene. Med
 * flere varsler vokser feltet (`topFieldHeight`). Med tre, der ett er langt, er
 * fem tjenester nede 20 og 17 piksler, og ti med to av dem nede 22 og 18, uten
 * at noe klippes. Er alle ti nede og ett av flere varsler er langt, klippes de
 * nederste radene.
 *
 * Er det fortsatt for høyt, klippes det nederst. Radene står med det verste
 * først, så de som er oppe, forsvinner først. Er mange nede, kan også noen av
 * dem klippes. Av samme grunn står «Sjekket kl. …» oppe ved overskriften og
 * ikke under radene. Overskriften teller alle med den verste statusen, også de
 * som ikke får plass.
 */
const HEADLINE_SCALE = 0.06;
/** Med få rader er det plass til en overskrift som leses på lang avstand. */
const ROOMY_HEADLINE_SCALE = 0.075;
const TITLE_SCALE = 0.036;
const NAME_SCALE = 0.038;
const DETAIL_SCALE = 0.032;
const MAX_HEADLINE_PX = 56;
const MAX_ROOMY_HEADLINE_PX = 74;
const MAX_TITLE_PX = 40;
const MAX_NAME_PX = 44;
const MAX_DETAIL_PX = 36;
const MIN_PX = 16;
const PADDING_SCALE = 0.045;

/** Flere rader enn dette deles i to kolonner når flaten er bred nok. */
const ONE_COLUMN_ROWS = 5;

/**
 * Så mye innhold får plass med stor overskrift og luftige rader. En rad med feil
 * teller dobbelt, siden den gjerne har to eller tre linjer. Uten det måtte all
 * skriften krympe når mange er nede, og da er det navnene som må kunne leses.
 */
const ROOMY_LINES = 6;

/**
 * Bredden på radene når de er få, av den korteste siden av flaten. Uten den
 * havner «Oppe» helt i kanten av skjermen, langt fra navnet det gjelder.
 */
const ROOMY_WIDTH_SCALE = 1;

/**
 * Bakgrunnen på radene. Den lysner lyse flater og gjør mørke mørkere, altså
 * alltid bort fra tekstfargen, så kontrasten blir bedre enn på selve flaten.
 */
const ROW_BACKGROUND = { light: 'rgba(255, 255, 255, 0.5)', dark: 'rgba(0, 0, 0, 0.2)' };

function StatusSlide({ title, checks, states, now, palette, above = null }) {
    return (
        <SlideSurface palette={palette} above={above}>
            {({ box, surface }) => {
                const view = healthView({ checks, states, now });
                return (
                    // Nøkkelen starter tilpasningen på nytt når feltet eller
                    // innholdet endrer seg. Av `checkedText` teller bare om den
                    // finnes: klokkeslettet er like langt hver gang, og endrer
                    // seg hvert minutt.
                    <Content
                        key={JSON.stringify([box, surface, title, view.headline, view.rows, view.checkedText !== null])}
                        title={title}
                        view={view}
                        palette={palette}
                        box={box}
                        surface={surface}
                    />
                );
            }}
        </SlideSurface>
    );
}

function Content({ title, view, palette, box, surface }) {
    const contentRef = useRef(null);
    const fit = useFitScale(contentRef);

    const unit = Math.min(surface.width, surface.height);
    const px = (scale, max) => Math.round(fit * Math.min(max, Math.max(MIN_PX, unit * scale)));
    const failing = view.rows.filter((row) => row.state !== 'up' && row.state !== 'checking').length;
    const roomy = view.rows.length + failing <= ROOMY_LINES && view.rows.length <= ONE_COLUMN_ROWS;
    const headlinePx = roomy
        ? px(ROOMY_HEADLINE_SCALE, MAX_ROOMY_HEADLINE_PX)
        : px(HEADLINE_SCALE, MAX_HEADLINE_PX);
    const titlePx = px(TITLE_SCALE, MAX_TITLE_PX);
    const namePx = px(NAME_SCALE, MAX_NAME_PX);
    const detailPx = px(DETAIL_SCALE, MAX_DETAIL_PX);
    const paddingY = Math.round(box.height * PADDING_SCALE);
    const paddingX = Math.round(box.width * PADDING_SCALE);
    const twoColumns = view.rows.length > ONE_COLUMN_ROWS && surface.width > surface.height;
    const text = { color: palette.text, overflowWrap: 'break-word' };

    return (
        <div ref={contentRef} style={{
            width: '100%',
            height: '100%',
            boxSizing: 'border-box',
            overflow: 'hidden',
            padding: `${paddingY}px ${paddingX}px`,
            display: 'flex',
        }}>
            {/* margin: auto sentrerer, men lar innhold som er for høyt renne
                over bare nedover. Se kommentaren i TextSlide.jsx. */}
            <div style={{ margin: 'auto', width: '100%', minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: `${Math.round(headlinePx * 0.5)}px` }}>
                    <HealthBadge state={view.rows[0]?.state} size={Math.round(headlinePx * (roomy ? 1.9 : 2.2))} ringColor={palette.text} />
                    <div style={{ minWidth: 0 }}>
                        {title && (
                            <LeadParagraph margin="none" style={{ ...text, fontSize: `${titlePx}px`, lineHeight: 1.25 }}>
                                {title}
                            </LeadParagraph>
                        )}
                        <Heading1 margin="none" style={{ ...text, fontSize: `${headlinePx}px`, lineHeight: 1.15 }}>
                            {view.headline}
                        </Heading1>
                        {view.checkedText && (
                            <LeadParagraph margin="none" style={{ ...text, fontSize: `${detailPx}px`, lineHeight: 1.3 }}>
                                {view.checkedText}
                            </LeadParagraph>
                        )}
                    </div>
                </div>
                {/* Radene fylles bortover, ikke nedover, så det verste står
                    øverst i begge kolonnene. */}
                <ul style={{
                    listStyle: 'none',
                    margin: `${Math.round(headlinePx * (roomy ? 0.6 : 0.45))}px auto 0`,
                    padding: 0,
                    maxWidth: roomy ? `${Math.round(unit * ROOMY_WIDTH_SCALE)}px` : 'none',
                    display: 'grid',
                    gridTemplateColumns: twoColumns ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
                    columnGap: `${Math.round(paddingX / 2)}px`,
                    rowGap: `${Math.round(namePx * (roomy ? 0.35 : 0.2))}px`,
                }}>
                    {view.rows.map((row) => (
                        <Row key={row.id} row={row} narrow={twoColumns} roomy={roomy} namePx={namePx} detailPx={detailPx} palette={palette} />
                    ))}
                </ul>
            </div>
        </div>
    );
}

/** Det som er bredere enn raden, kuttes med «…» i stedet for å skyve ut resten. */
const ELLIPSIS = { minWidth: 0, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

/**
 * En rad: merket, navnet og teksten, og under dem delene som feiler.
 *
 * Teksten står til høyre for navnet når begge får plass, ellers under det
 * (`flexWrap`). Et langt navn ville ellers blitt kuttet for å gi plass til
 * «Får ikke svar siden …», og navnet er det leseren trenger.
 *
 * I to kolonner (`narrow`) er det nesten aldri plass til begge når noe er galt.
 * Da står teksten alltid under, ellers ville bare de korteste navnene hatt den
 * ved siden av, og lista blitt ujevn.
 */
function Row({ row, narrow, roomy, namePx, detailPx, palette }) {
    const below = narrow && row.state !== 'up' && row.state !== 'checking';
    const detail = { ...ELLIPSIS, fontSize: `${detailPx}px`, lineHeight: 1.3 };

    return (
        <li style={{
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            gap: `${Math.round(namePx * 0.5)}px`,
            minWidth: 0,
            padding: `${Math.round(namePx * (roomy ? 0.4 : 0.08))}px ${Math.round(namePx * 0.6)}px`,
            borderRadius: `${Math.round(namePx * 0.4)}px`,
            backgroundColor: ROW_BACKGROUND[palette.mode],
            color: palette.text,
        }}>
            <HealthBadge state={row.state} size={Math.round(namePx * 1.3)} ringColor={palette.text} />
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: `${namePx}px` }}>
                    <span style={{ ...ELLIPSIS, fontSize: `${namePx}px`, lineHeight: 1.3, fontWeight: 600 }}>{row.name}</span>
                    <span style={below ? { ...detail, flexBasis: '100%' } : detail}>{row.text}</span>
                </div>
                {row.componentsText && <div style={detail}>{row.componentsText}</div>}
            </div>
        </li>
    );
}

export default StatusSlide;
