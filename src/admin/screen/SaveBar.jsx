import { SmallAlertBox } from '@entur/alert';
import { PrimaryButton } from '@entur/button';

/**
 * «Lagre» og meldingene om lagringen, fast nederst i vinduet.
 *
 * Linja vises bare når det er noe å si: ulagrede endringer, en lagring som
 * pågår, eller utfallet av den siste. Uten endringer er det ingenting å lagre,
 * og en knapp som alltid står der, sier ikke fra om at noe er ulagret.
 *
 * `messages` er feilene som ikke har noe eget felt å stå ved ennå (se
 * `BoardConfigForm`). `canSave` er usann til fasitene til julekalenderen er
 * hentet: en lagring uten dem ville slettet dem.
 */
function SaveBar({ dirty, saving, saved, saveError, keysError, canSave, messages, onSave }) {
    if (!dirty && !saving && !saved && !saveError && !keysError) {
        return null;
    }

    return (
        <div className="save-bar" role="region" aria-label="Lagring">
            <div className="save-bar__messages">
                {messages.length > 0 && (
                    <SmallAlertBox variant="negative">
                        Skjermen har feil som må rettes før den kan lagres: {messages.join(' ')}
                    </SmallAlertBox>
                )}
                {keysError && (
                    <SmallAlertBox variant="negative">
                        Kunne ikke hente fasitene til julekalenderen. Last siden på nytt før du lagrer.
                    </SmallAlertBox>
                )}
                {saveError && <SmallAlertBox variant="negative">{saveError}</SmallAlertBox>}
                {saved && !saving && !dirty && (
                    <SmallAlertBox variant="success">
                        Lagret. Skjermen oppdaterer seg selv innen noen sekunder.
                    </SmallAlertBox>
                )}
            </div>
            {(dirty || saving) && (
                <PrimaryButton type="button" onClick={onSave} disabled={saving || !canSave}>
                    {saving ? 'Lagrer …' : 'Lagre'}
                </PrimaryButton>
            )}
        </div>
    );
}

export default SaveBar;
