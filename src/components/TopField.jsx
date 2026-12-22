import { Contrast } from '@entur/layout';

import { useBoardAlerts } from '../alerts/useBoardAlerts';
import AlertBanner from './AlertBanner';
import Carousel from './Carousel';
import ErrorBoundary from './ErrorBoundary';
import StatusSlide from './StatusSlide';
import TextSlide from './TextSlide';
import TopLogo from './TopLogo';
import WelcomeScene from './WelcomeScene';

/** Elementtypene toppfeltet kan rendre. */
const TOP_TYPES = ['welcome', 'text', 'status'];

/**
 * Høyden på toppfeltet når det er en karusell, altså alt annet enn ett
 * velkomstbilde alene.
 *
 * Feltet skal ikke endre høyde når sliden bytter, så høyden er fast og ikke
 * styrt av innholdet. 42vh er et utgangspunkt, ikke et mål: Task 11 måler den
 * på høykant 1080×1920 med varsler, tekstsider og velkomstbildet som slide.
 * Velkomstbildet tegnes kompakt i et felt med denne høyden (`compact` i
 * WelcomeScene.jsx), så overskrift, hilsen og åpningstider får plass. Logoen er
 * den samme som ellers.
 */
export const TOP_FIELD_HEIGHT = '42vh';

/**
 * Toppfeltet: logoen, varslene, og velkomstbildet, tekstsider eller driftsstatus.
 *
 * Entur-logoen står alltid øverst, på de samme pikslene uansett hva feltet
 * viser (`TopLogo`): i alle tilfellene under, med og uten midtfelt, stripe og
 * varsler. Derfor ligger progress-baren i karusellen over innholdet
 * (`progressOnTop`), og ingenting annet kan stå over logoen.
 *
 * Varslene abonneres på her, én gang, og ikke i banneret. Da kobles de ikke til
 * på nytt hver gang karusellen bytter slide og banneret flytter seg.
 *
 * Tre tilfeller:
 *
 * - **Ett velkomstbilde og ingenting annet.** Bildet i full størrelse, med
 *   høyden fra `sceneHeight` i WelcomeScene.jsx og varslene inne i bildet.
 *   Bortsett fra logoen ser det ut som før toppen ble en karusell.
 * - **Ingen aktive elementer.** Logoen og varslene i en smal stripe på
 *   `topSurface`. Er midten også tom, fyller stripa skjermen.
 * - **Ellers** en karusell med `topSurface`. Logoen og varslene står øverst på
 *   tekstsiden og driftsstatusen. Er velkomstbildet sliden, står de inne i
 *   bildet som før. Har feltet fast høyde (det er et midtfelt under), tegnes
 *   bildet kompakt.
 *
 * `health` er svarene fra helsesjekkene, per adresse. `App` eier hentingen, så
 * den går videre mens en annen slide vises. `now` er klokka i `App`.
 */
function TopField({ boardId, elements: allElements, palette, welcomeProps, health, now, hasMiddle, hasBottom }) {
    const alerts = useBoardAlerts(boardId);
    // Typer feltet ikke kan vise ennå, teller ikke med når vi avgjør om toppen
    // er «bare velkomstbildet». Ellers ville en ukjent type gjort et felt med
    // ett velkomstbilde til en karusell med én slide og fast høyde.
    const elements = allElements.filter((element) => TOP_TYPES.includes(element.type));
    const alertSlot = (
        <ErrorBoundary>
            <AlertBanner alerts={alerts} />
        </ErrorBoundary>
    );

    // Stripa er like høy som innholdet, så midtfeltet får resten. Uten midtfelt
    // fyller den skjermen, ellers sto resten av skjermen tom.
    if (elements.length === 0) {
        const Surface = palette.mode === 'dark' ? Contrast : 'div';
        return (
            <Surface style={{ flex: hasMiddle ? '0 0 auto' : 1, width: '100vw', backgroundColor: palette.background, color: palette.text }}>
                <TopLogo mode={palette.mode} />
                {alertSlot}
            </Surface>
        );
    }

    if (elements.length === 1 && elements[0].type === 'welcome') {
        return (
            <WelcomeScene
                {...welcomeProps}
                alertSlot={alertSlot}
                fillsField={!hasMiddle}
                hasBottom={hasBottom}
            />
        );
    }

    // Fast høyde bare når det er et midtfelt under. Uten fyller toppen resten,
    // og da er det plass til bildet i full størrelse.
    const fixedHeight = hasMiddle;

    // Det som står over innholdet på tekstsiden og driftsstatusen.
    const above = (
        <>
            <TopLogo mode={palette.mode} />
            {alertSlot}
        </>
    );

    const slides = elements.map((element) => {
        if (element.type === 'welcome') {
            return {
                id: element.id,
                // Karusellen sentrerer sliden i en rad. Kolonnen rundt gir
                // `fillsField` (flex: 1) en høyde å fylle.
                node: (
                    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                        <WelcomeScene
                            {...welcomeProps}
                            alertSlot={alertSlot}
                            fillsField
                            hasBottom={hasBottom}
                            compact={fixedHeight}
                        />
                    </div>
                ),
            };
        }
        if (element.type === 'text') {
            return {
                id: element.id,
                // Logoen og varslene går inn i tekstsiden, så flaten og
                // `Contrast` er én wrapper for alt. Ingen ErrorBoundary rundt
                // hele sliden: TextSlide har en rundt innholdet sitt, og
                // `alertSlot` sin egen, så en feil i teksten tar ikke med seg
                // logoen og varslene.
                node: (
                    <TextSlide
                        title={element.title}
                        body={element.body}
                        illustration={element.illustration}
                        palette={palette}
                        above={above}
                    />
                ),
            };
        }
        if (element.type === 'status') {
            return {
                id: element.id,
                // Uten ErrorBoundary rundt, av samme grunn som tekstsiden.
                node: (
                    <StatusSlide
                        title={element.title}
                        checks={element.checks}
                        states={health}
                        now={now}
                        palette={palette}
                        above={above}
                    />
                ),
            };
        }
        return null;
    }).filter(Boolean);

    // Uten midtfelt er det ingenting under som trenger plassen, og et felt på
    // fast høyde ville latt resten av skjermen stå tom. Da fyller toppen
    // resten, som velkomstbildet gjør alene. Høyden endrer seg fortsatt ikke
    // når sliden bytter.
    const height = fixedHeight
        ? { flex: `0 0 ${TOP_FIELD_HEIGHT}`, height: TOP_FIELD_HEIGHT }
        : { flex: 1, minHeight: 0 };

    return (
        <div style={{ ...height, width: '100vw', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <Carousel slides={slides} palette={palette} progressOnTop />
        </div>
    );
}

export default TopField;
