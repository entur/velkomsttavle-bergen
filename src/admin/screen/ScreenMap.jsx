import { surfacePalette } from '../../boards/surfaces';

/**
 * Et lite kart over skjermen ved siden av feltene: tre felt i omtrent samme
 * forhold som på skjermen (4:5:1), i fargene feltene har valgt. Feltet med åpent
 * skjema er markert, og trykk på et felt blar siden dit.
 *
 * Kartet står fast mens man blar (`position: sticky` i admin.css), så man ser
 * hvor på skjermen man er. På smal skjerm er det ikke plass, og da er det borte.
 */
function ScreenMap({ fields, activeField, onGo }) {
    return (
        <nav className="screen-map" aria-label="Kart over skjermen">
            <div className="screen-map__frame">
                {fields.map((field) => {
                    const palette = surfacePalette(field.surface);
                    const active = field.field === activeField;
                    return (
                        <button
                            key={field.field}
                            type="button"
                            className={active ? 'screen-map__field screen-map__field--active' : 'screen-map__field'}
                            style={{ flexGrow: field.ratio, backgroundColor: palette.background, color: palette.text }}
                            aria-current={active ? 'true' : undefined}
                            onClick={() => onGo(field.field)}
                        >
                            {field.short}
                        </button>
                    );
                })}
            </div>
            <p className="screen-map__caption">Trykk for å gå til feltet.</p>
        </nav>
    );
}

export default ScreenMap;
