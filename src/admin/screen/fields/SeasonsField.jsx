import { SmallAlertBox } from '@entur/alert';
import { TertiaryButton } from '@entur/button';

import DayMonthField from '../DayMonthField';
import { DEFAULT_SEASONS, SCENES, SCENE_LABELS, normalizeSeasons, sceneAt } from '../../../boards/season';
import { networkNow } from '../../../time/networkClock';

/**
 * Periodene for jul og de fire årstidene, én rad hver, med fra og til som
 * `DD.MM`.
 *
 * «Nå» regnes med de samme periodene som skjermen bruker, etter
 * normaliseringen: en dato som ikke er ferdig skrevet, gir standardperioden for
 * den årstiden, slik den gjør på skjermen. Feilen under tabellen sier fra om
 * den før lagring.
 *
 * Rekkefølgen er `SCENES`, som også er rekkefølgen periodene vinner i: jul
 * først.
 */
function SeasonsField({ value, onChange, error }) {
    const seasons = value || {};
    const now = SCENE_LABELS[sceneAt(networkNow(), normalizeSeasons(seasons))];

    function change(scene, changes) {
        onChange({ ...seasons, [scene]: { ...seasons[scene], ...changes } });
    }

    function reset() {
        const fresh = {};
        for (const scene of SCENES) {
            fresh[scene] = { from: DEFAULT_SEASONS[scene].from, to: DEFAULT_SEASONS[scene].to };
        }
        onChange(fresh);
    }

    return (
        <fieldset className="seasons-field">
            <legend>Årstider</legend>
            <p className="seasons-field__help">
                Velkomstbildet bytter landskap etter årstiden. Jul vinner når periodene
                overlapper. En dato ingen periode dekker, får årstiden etter måneden.
            </p>
            <div className="seasons-table">
                {SCENES.map((scene) => {
                    const season = seasons[scene] || {};
                    return (
                        <div key={scene} className="seasons-table__row" role="group" aria-label={SCENE_LABELS[scene]}>
                            <span className="seasons-table__name">{SCENE_LABELS[scene]}</span>
                            <DayMonthField
                                label="Fra"
                                value={season.from}
                                onChange={(from) => change(scene, { from })}
                            />
                            <DayMonthField
                                label="Til"
                                value={season.to}
                                onChange={(to) => change(scene, { to })}
                            />
                        </div>
                    );
                })}
            </div>
            {error && <SmallAlertBox variant="negative">{error}</SmallAlertBox>}
            <div className="seasons-field__now">
                <span>Nå: {now}</span>
                <TertiaryButton type="button" onClick={reset}>Tilbakestill</TertiaryButton>
            </div>
        </fieldset>
    );
}

export default SeasonsField;
