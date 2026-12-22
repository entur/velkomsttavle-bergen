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
 * Skriften regnes av hele flaten og krymper om innholdet ikke får plass, som i
 * `TextSlide`. Målt på høykant 1080×1920 i toppfeltet på 42vh, med logo og ett
 * kort varsel (tittel og én linje): navnene er 31 piksler og teksten 26. Med fem
 * tjenester nede, lange navn og komponenter blir de 25 og 21, og med ti nede 18
 * og 15. Med ett varsel på 400 tegn (fem linjer) blir de samme tallene 20 og 17
 * for fem nede, og 15 og 13 for ti. Alle radene er synlige i disse tilfellene.
 * Med flere varsler vokser feltet (`topFieldHeight`). Med tre, der ett er langt,
 * er fem tjenester nede 21 og 18 piksler, og ti med lange navn, to av dem nede,
 * 20 og 17, uten at noe klippes. Er alle ti nede og ett av flere varsler er
 * langt, klippes de to nederste radene.
 *
 * Er det fortsatt for høyt, klippes det nederst. Radene står med det verste
 * først, så de som er oppe, forsvinner først. Er mange nede, kan også noen av
 * dem klippes. Av samme grunn står «Sjekket kl. …» oppe ved overskriften og
 * ikke under radene. Overskriften teller alle med den verste statusen, også de
 * som ikke får plass.
 */
const HEADLINE_SCALE = 0.06;
const TITLE_SCALE = 0.036;
const NAME_SCALE = 0.038;
const DETAIL_SCALE = 0.032;
const MAX_HEADLINE_PX = 56;
const MAX_TITLE_PX = 40;
const MAX_NAME_PX = 44;
const MAX_DETAIL_PX = 36;
const MIN_PX = 16;
const PADDING_SCALE = 0.045;

/** Flere rader enn dette deles i to kolonner når flaten er bred nok. */
const ONE_COLUMN_ROWS = 5;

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
    const headlinePx = px(HEADLINE_SCALE, MAX_HEADLINE_PX);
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
                <div style={{ display: 'flex', alignItems: 'center', gap: `${Math.round(headlinePx * 0.6)}px` }}>
                    <HealthBadge state={view.rows[0]?.state} size={Math.round(headlinePx * 2.2)} ringColor={palette.text} />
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
                    margin: `${Math.round(headlinePx * 0.45)}px 0 0`,
                    padding: 0,
                    display: 'grid',
                    gridTemplateColumns: twoColumns ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
                    columnGap: `${paddingX}px`,
                    rowGap: `${Math.round(namePx * 0.3)}px`,
                }}>
                    {view.rows.map((row) => (
                        <Row key={row.id} row={row} narrow={twoColumns} namePx={namePx} detailPx={detailPx} palette={palette} />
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
function Row({ row, narrow, namePx, detailPx, palette }) {
    const below = narrow && row.state !== 'up' && row.state !== 'checking';
    const detail = { ...ELLIPSIS, fontSize: `${detailPx}px`, lineHeight: 1.3 };

    return (
        <li style={{ display: 'flex', alignItems: 'center', gap: `${Math.round(namePx * 0.5)}px`, minWidth: 0, color: palette.text }}>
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
