import { SmallAlertBox } from '@entur/alert';
import { base } from '@entur/tokens';

import { SURFACES, SURFACE_LABELS, surfacePalette } from '../boards/surfaces';

const UNSELECTED_BORDER = base.light.baseColors.stroke.subdued;

/**
 * Fargevalget for én flate, som ti fargeprøver i to rader à fem (se
 * .surface-grid i admin.css).
 *
 * Hvert kort har flatens egen bakgrunn, og navnet skrevet på i flatens egen
 * tekstfarge. Kortet viser dermed alle tre tingene i én figur: navnet, fargen,
 * og at valget avgjør lys eller mørk modus — «Mørk blå» står hvitt, «Fersken»
 * står blått. Fargene kommer fra surfacePalette, samme kilde tavla rendrer
 * fra, så en prøve kan ikke komme på avveie fra det skjermen viser.
 *
 * Under panseret er det vanlige radio-inputs — visuelt skjult, men fortsatt der
 * for tastatur og skjermleser. Fokusringen flyttes til kortet med
 * .surface-option:focus-within i admin.css.
 *
 * Kantlinja er der i begge tilstandene, ikke bare den valgte: uten den
 * forsvinner den hvite flaten i admin-sidens hvite bakgrunn.
 *
 * Valgt kant bruker flatens egen tekstfarge, ikke en fast farge: en fast
 * mørkeblå kant er usynlig på nettopp den mørkeblå flaten, siden det er samme
 * verdi som bakgrunnen. Tekstfargen har alltid minst 4.5 i kontrast mot sin
 * egen bakgrunn — det garanterer surfaces.test.mjs for alle ti flatene — så
 * kanten er alltid synlig, uansett hvilken flate som er valgt.
 */
function SurfacePicker({ name, label, value, onChange, error }) {
    return (
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend style={{ marginBottom: '0.5rem', fontWeight: 600 }}>{label}</legend>
            <div className="surface-grid">
                {SURFACES.map((surface) => {
                    const palette = surfacePalette(surface);
                    const selected = value === surface;
                    return (
                        <label
                            key={surface}
                            className="surface-option"
                            style={{
                                cursor: 'pointer',
                                borderRadius: '0.5rem',
                                padding: '0.5rem',
                                minHeight: '3.5rem',
                                boxSizing: 'border-box',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.375rem',
                                textAlign: 'center',
                                lineHeight: 1.2,
                                backgroundColor: palette.background,
                                color: palette.text,
                                border: `2px solid ${selected ? palette.text : UNSELECTED_BORDER}`,
                                // Valgt kort får en ekstra ring utenfor kanten, så valget
                                // synes også på de lyse flatene der kanten er tynn.
                                boxShadow: selected ? `0 0 0 2px #ffffff, 0 0 0 4px ${palette.text}` : 'none',
                                fontWeight: selected ? 700 : 400,
                            }}
                        >
                            <input
                                type="radio"
                                name={name}
                                value={surface}
                                checked={selected}
                                onChange={() => onChange(surface)}
                                style={{ position: 'absolute', width: '1px', height: '1px', opacity: 0, margin: 0 }}
                            />
                            {selected && <span aria-hidden="true">✓</span>}
                            {SURFACE_LABELS[surface]}
                        </label>
                    );
                })}
            </div>
            {error && (
                <div style={{ marginTop: '0.5rem' }}>
                    <SmallAlertBox variant="negative">{error}</SmallAlertBox>
                </div>
            )}
        </fieldset>
    );
}

export default SurfacePicker;
