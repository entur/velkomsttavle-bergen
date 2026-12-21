import { Contrast } from '@entur/layout';

import { useBoardAlerts } from '../alerts/useBoardAlerts';
import AlertBanner from './AlertBanner';
import Carousel from './Carousel';
import ErrorBoundary from './ErrorBoundary';
import TextSlide from './TextSlide';
import WelcomeScene from './WelcomeScene';

/** Elementtypene toppfeltet kan rendre. */
const TOP_TYPES = ['welcome', 'text'];

/**
 * Høyden på toppfeltet når det er en karusell, altså alt annet enn ett
 * velkomstbilde alene.
 *
 * Feltet skal ikke endre høyde når sliden bytter, så høyden er fast og ikke
 * styrt av innholdet. 42vh er et utgangspunkt, ikke et mål: Task 11 måler den
 * på høykant 1080×1920 med varsler, tekstsider og velkomstbildet som slide.
 * Velkomstbildet har logoen sin i de øverste 36vh (`LOGO_AREA` i
 * WelcomeScene.jsx), så i et felt på 42vh er det lite plass igjen til hilsenen.
 */
export const TOP_FIELD_HEIGHT = '42vh';

/**
 * Toppfeltet: velkomstbildet, tekstsider og varslene.
 *
 * Varslene abonneres på her, én gang, og ikke i banneret. Da kobles de ikke til
 * på nytt hver gang karusellen bytter slide og banneret flytter seg.
 *
 * Tre tilfeller:
 *
 * - **Ett velkomstbilde og ingenting annet.** Bildet rendres som før, med
 *   høyden fra `sceneHeight` i WelcomeScene.jsx og varslene inne i bildet.
 *   En tavle med bare velkomstbildet skal se ut nøyaktig som før toppen ble en
 *   karusell.
 * - **Ingen aktive elementer.** Bare varslene, øverst på skjermen.
 * - **Ellers** en karusell med `topSurface`. Varslene står øverst i feltet,
 *   over sliden. Er velkomstbildet sliden, står de inne i bildet som før.
 */
function TopField({ boardId, elements: allElements, palette, welcomeProps, hasMiddle, hasBottom }) {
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

    if (elements.length === 0) {
        return alertSlot;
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

    const slides = elements.map((element) => {
        if (element.type === 'welcome') {
            return {
                id: element.id,
                // Karusellen sentrerer sliden i en rad. Kolonnen rundt gir
                // `fillsField` (flex: 1) en høyde å fylle.
                node: (
                    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                        <WelcomeScene {...welcomeProps} alertSlot={alertSlot} fillsField hasBottom={hasBottom} />
                    </div>
                ),
            };
        }
        if (element.type === 'text') {
            return {
                id: element.id,
                node: (
                    <OnSurface palette={palette}>
                        {alerts.length > 0 && <div style={{ paddingTop: '1.5rem', flex: '0 0 auto' }}>{alertSlot}</div>}
                        <div style={{ flex: 1, minHeight: 0 }}>
                            <ErrorBoundary>
                                <TextSlide
                                    title={element.title}
                                    body={element.body}
                                    illustration={element.illustration}
                                    palette={palette}
                                />
                            </ErrorBoundary>
                        </div>
                    </OnSurface>
                ),
            };
        }
        return null;
    }).filter(Boolean);

    // Uten midtfelt er det ingenting under som trenger plassen, og et felt på
    // fast høyde ville latt resten av skjermen stå tom. Da fyller toppen
    // resten, som velkomstbildet gjør alene. Høyden endrer seg fortsatt ikke
    // når sliden bytter.
    const height = hasMiddle
        ? { flex: `0 0 ${TOP_FIELD_HEIGHT}`, height: TOP_FIELD_HEIGHT }
        : { flex: 1, minHeight: 0 };

    return (
        <div style={{ ...height, width: '100vw', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <Carousel slides={slides} palette={palette} />
        </div>
    );
}

/**
 * Flaten under en slide som ikke har sin egen himmel. Varslene står på den,
 * så den mørke varianten av `BannerAlertBox` må følge flaten via `Contrast`,
 * slik den gjør inne i velkomstbildet.
 */
function OnSurface({ palette, children }) {
    const Surface = palette.mode === 'dark' ? Contrast : 'div';
    return (
        <Surface style={{
            width: '100%',
            height: '100%',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: palette.background,
            color: palette.text,
        }}>
            {children}
        </Surface>
    );
}

export default TopField;
