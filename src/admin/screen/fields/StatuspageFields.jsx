import { useEffect, useRef, useState } from 'react';
import { SmallAlertBox } from '@entur/alert';
import { TertiaryButton } from '@entur/button';
import { Checkbox, Fieldset } from '@entur/form';
import { Paragraph } from '@entur/typography';

import { componentChoices, toggleComponent } from '../../../statuspage/componentChoices';
import { fetchSummary } from '../../../statuspage/statuspageSummary';

/**
 * Driftsmeldingene: hvilke tjenester på status.entur.org stripa skal følge.
 *
 * Lista hentes når skjemaet åpnes. De valgte ligger i draften med navn, så de
 * vises og kan endres selv om hentingen feiler.
 */
function StatuspageFields({ element, errors, onChange }) {
    // `components` er `null` til lista er hentet.
    const [list, setList] = useState({ status: 'loading', components: null });
    const mounted = useRef(false);
    // Knappen blir stående mens den prøver igjen, ellers mister den fokus.
    const [retried, setRetried] = useState(false);

    async function load() {
        setList({ status: 'loading', components: null });
        const summary = await fetchSummary();
        if (mounted.current) {
            setList(summary
                ? { status: 'ready', components: summary.components }
                : { status: 'failed', components: null });
        }
    }

    // Skjemaet lukkes når et annet kort åpnes, og svaret kan komme etter det.
    useEffect(() => {
        mounted.current = true;
        load();
        return () => {
            mounted.current = false;
        };
    }, []);

    const selected = new Set(element.components.map((component) => component.id));

    return (
        <>
            <Paragraph margin="none">
                Stripa viser hendelser og vedlikehold fra status.entur.org for tjenestene du velger.
                Planlagt vedlikehold vises fra et døgn før det starter.
            </Paragraph>
            <div role="status">
                {list.status === 'loading' && <Paragraph margin="none">Henter tjenestene …</Paragraph>}
                {list.status === 'failed' && (
                    <SmallAlertBox variant="negative">Fikk ikke hentet tjenestene fra status.entur.org.</SmallAlertBox>
                )}
            </div>
            {(list.status === 'failed' || (retried && list.status === 'loading')) && (
                <div>
                    <TertiaryButton
                        type="button"
                        aria-disabled={list.status === 'loading'}
                        onClick={() => {
                            if (list.status === 'failed') {
                                setRetried(true);
                                load();
                            }
                        }}
                    >
                        Prøv igjen
                    </TertiaryButton>
                </div>
            )}
            <div className="statuspage-groups">
                {componentChoices(list.components, element.components).map((group) => (
                    <Fieldset key={group.label} label={group.label}>
                        {group.components.map((component) => (
                            <Checkbox
                                key={component.id}
                                checked={selected.has(component.id)}
                                onChange={(event) => onChange({
                                    components: toggleComponent(element.components, component, event.target.checked),
                                })}
                            >
                                {component.name}
                            </Checkbox>
                        ))}
                    </Fieldset>
                ))}
            </div>
            {errors.components && <SmallAlertBox variant="negative">{errors.components}</SmallAlertBox>}
        </>
    );
}

export default StatuspageFields;
